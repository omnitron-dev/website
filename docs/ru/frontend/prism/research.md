---
sidebar_position: 12
id: "ru/frontend/prism/research"
slug: "/ru/docs/frontend/prism/research"
title: "Исследовательские рабочие пространства"
description: "Научные документы, блочное редактирование и типизированные графы знаний с общей темой MUI."
locale: "ru"
canonicalId: "frontend/prism/research"
canonicalSha256: "e96c775f8eab0097"
---

# Исследовательские рабочие пространства {#research-workspaces}

Prism предоставляет независимо компонуемые компоненты для исследовательских приложений:

| Компонент | Импорт | Назначение |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Отрисовка Markdown, формул, автономных диаграмм Mermaid (`embeddedMedia="text"` со строгим белым списком текстовых блок-схем), индексируемых многостраничных статей, постраничных сравнений (с управляемой и неуправляемой навигацией по изменениям и `renderChangeActions`) и точных цитат с привязкой к исходному тексту (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Редактирование научных блоков, таблиц и визуальных формул LaTeX с совместной работой в реальном времени через Netron (`ResearchCollaboration`, `createNetronResearchTransport`), надёжными офлайн-черновиками (`openResearchDraft`, `listResearchDrafts`), историей редакций, привязанными обсуждениями и предложениями |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Проектирование условных многоэтапных маршрутов рецензирования (`createResearchRoute`, `researchRouteError`), анализ статистики и тенденций рецензирования (`exportReviewOverview`, `researchReviewMetrics`), а также управление личными уведомлениями во входящих |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Просмотр сущностей, типизированных связей и вложенных окрестностей с навигацией, сохраняющей фокус, и ограниченными портами |

Импортируйте соответствующий подпуть `styles.css` для каждого компонента. Отрисовывайте их
внутри темы Prism вашего приложения. Кнопки, поля поиска, диалоги вставки и меню блоков
используют MUI, поэтому переопределения компонентов и настройки локали приложения
применяются и внутри рабочего пространства.

`parseResearchMarkdown` распознаёт строчные и блочные формулы без загрузки рендерера
формул. Передавайте `sourceProfile="docusaurus"` в `ResearchDocument` или
`parseResearchMarkdown` при отрисовке документов, в которых используются явные якоря
заголовков `{#id}`, ссылки вида `#fragment` с пространством имён и выноски в стиле Docusaurus
(`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вложенные выноски с дополнительными
двоеточиями у внешней пары, буквальные непарные открывающие маркеры с применением ограничений
глубины до схлопывания, нетронутые разделители внутри кода, формул и сырого HTML, а также
выноски сразу после завершённого HTML-комментария или простого парного `<div>`; сложные
HTML-блоки требуют пустой строки; профиль по умолчанию `'research'` обрабатывает заголовки
буквально). Просмотрщик и редактор выполняют отрисовку через объявленную зависимость KaTeX
в Prism; токенизатор Markdown поставляется в составе Prism. Потребителям не нужно
переопределять вторую версию рендерера. Диаграммы центрируются до своей естественной ширины
и на узких экранах сжимаются до 75 % перед появлением горизонтальной прокрутки; пользовательские
рендереры могут использовать ту же логику размеров через `diagramMediaStyle(viewBox, fit)` и
`useDiagramFontRevision(fontFamily)` из `@omnitron-dev/prism/components/doc-layout`.

## Единая визуальная система {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ru" />

Цвета берутся из `theme.palette`, а радиусы скругления редактора и графа — из
`theme.shape.borderRadius`. Переопределяйте их через [тему Prism](./theme.md), вместо
того чтобы добавлять глобальные CSS-правила для `button` или `input`.
Научные компоненты также предоставляют две наследуемые CSS-переменные:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Первая управляет структурными границами. Вторая управляет клавиатурным фокусом
и индикатором вставки в редакторе. Выделение меняет цвет без смещения
раскладки. Узлы, элементы управления, рёбра React Flow и индекс с поддержкой поиска наследуют
ту же палитру. Нативные элементы управления холстом остаются ограниченными областью графа.

`className` и `sx` позволяют настраивать композицию каждого экземпляра. Подписи графа и редактора
настраиваются: передайте объект `labels` для локализации элементов управления. Слот графа
`renderDetails` может содержать специфичную для приложения информацию о редакциях и верификации,
не связывая Prism с бэкендом этого приложения.

## Разделение семантики документов и знаний {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ru" />

`ResearchEditor` принимает `initialSource`. Его колбэк `onChange` передаёт
`ResearchSnapshot`; вызовите `getSource()`, чтобы получить точный текущий исходный текст.
Императивный метод `ResearchEditorHandle.getSnapshot()` считывает то же состояние,
включая последнюю доставленную транзакцию. Если фильтр ProseMirror отклоняет транзакцию
редактирования документа, исходного текста блока или ссылки, редактор генерирует событие
`source_rejected` и оставляет диалог редактирования открытым, сохраняя ввод пользователя. При загрузке
другой редакции замените React-ключ или явно согласуйте существующий черновик перед его
заменой. `readOnly` отключает редактирование непосредственно на поверхности contenteditable.

Зарегистрированные научные виджеты используют явные записи типа и версии. Документ
не может авторизовать новые исполняемые виджеты. Неподдерживаемые исходные блоки
сохраняются, а изменение реестра виджетов хоста не приводит к сбросу черновика.

`KnowledgeGraph` принимает `KnowledgeGraphData` со стабильными идентификаторами сущностей
и связей. У связей есть упорядоченные входные и выходные порты: они не сглаживаются
в произвольные попарные рёбра. Компонент проверяет ссылки перед проекцией
и ограничивает отображаемую окрестность параметром `visibleBudget`.
Пропущенные связи подсчитываются явно. Перетаскивание изменяет визуальные координаты
через `onLayoutChange`, но не меняет саму связь знаний.

Роли рёбер измеряются и размещаются совместно, с непересекающимися прямоугольниками подписей,
которые также не заходят на границы узлов. Пунктирные выноски сохраняют привязку к смещённым
подписям; повторяющиеся роли никогда не объединяются. `edgeLabelGap` и `edgeLabelMaxWidth`
настраивают отступы и перенос строк. Подгонка по области просмотра учитывает размеры подписей.
Клик по линии выбирает связь; перетаскивание по-прежнему меняет только координаты.
Разворачивание графа открывает полноэкранный диалог, доступное имя которого берётся из
видимого заголовка графа (`labels.title`), а нажатие Escape или кнопки сворачивания
возвращает клавиатурный фокус на встроенную кнопку разворачивания (`labels.expand` /
`labels.collapse`).

Хост отвечает за хранение данных, права доступа, выбор редакций и проверку доказательств.
Визуальное выделение или отрисованная формула не являются сертификатом доказательства. Передавайте
статус верификации и диагностику со стороны хоста через `renderDetails` и
обычные компоненты Prism.

## Формулы на месте {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ru" />

Строчные и выключные формулы открываются непосредственно внутри документа. Нажмите на формулу или
перейдите в соседнюю строчную формулу клавишей со стрелкой. `Ctrl/Command + Shift + M`
вставляет строчную формулу. `Escape` или `Enter` возвращают к документу;
`Shift + Enter` остаётся доступным для MathLive. Стрелки на границах выводят курсор из
формулы. Выключная формула, у которой нет доступного текстового соседа, при выходе создаёт один
редактируемый абзац. Правки формул участвуют в истории отмены и повтора
документа, включая правки из поля исходного текста LaTeX.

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

`math.labels` локализует элементы управления хоста; `math.locale` задаёт локаль
MathLive. MathLive использует общие для всего документа локаль и виртуальную клавиатуру. Редакторы на
одной странице должны разделять локаль приложения. Хост может настраивать макросы,
строчные сокращения и сочетания клавиш через `math.options`. Это начальные
доверенные настройки: чтобы заменить их, перемонтируйте поле ввода. Импортированный текст документа
никогда не передаёт исполняемую конфигурацию.

`MathInput` также можно использовать независимо. Передавайте управляемые `value` и
`onChange`; возврат `false` синхронно отклоняет правку. `onExit` возвращает
фокус хосту, а `onHistory` делегирует отмену и повтор его истории
транзакций. `readOnly`, подписи и значение остаются реактивными. Хост отвечает за хранение
черновиков и разрешение конфликтов.

Визуальным движком выступает [MathLive](https://mathlive.io/mathfield/guides/integration/),
загружаемый при первом редактировании. Шрифты встроены локально; компонент не загружает
ресурсы с CDN, звуковые файлы или вычислительный движок. Элементы управления MUI и цвета клавиатуры
наследуют тему Prism. Санитайзер сохраняет математическую вёрстку, редактируемый
приёмник ввода и локальные SVG-иконки, удаляя активную разметку и ссылки на внешние ресурсы.
Если загрузка визуального режима завершается сбоем, поле исходного кода LaTeX остаётся работоспособным.

Незатронутый блок сохраняет свой точный исходный текст, включая символы конца строки. Отредактированный
блок сериализуется как Markdown/LaTeX; соседние незатронутые блоки остаются
побайтово идентичными. Неподдерживаемые метаданные формул остаются в редакторе блоков, сохраняющем
исходный код. Пустой визуальный слот явно сохраняется как `\placeholder{}`. Синтаксические
ошибки остаются видимыми вместе со своим исходным кодом. Ограничения ввода и документа отклоняют
изменение атомарно, а не сохраняют усечённое выражение.

Это редактирование нотации. Оно не устанавливает математическую эквивалентность,
не проверяет доказательства и не выдаёт сертификаты; эти операции относятся к сервису
верификации хоста. Ограничения длины не задают временного предела для произвольного
LaTeX или доверенных пользовательских макросов.

### Значки наблюдений в графах знаний {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` и `KnowledgeRelation` принимают необязательный параметр `badges: readonly KnowledgeBadge[]`.
Каждый значок имеет `label` и необязательный `tone` MUI (`default`, `info`, `success`, `warning`, `error`).
На холсте и в индексе отрисовываются одни и те же переносимые чипы MUI; текст значков участвует в поиске по индексу.
Обновление наблюдений сохраняет идентичность объектов, выделение и структуру инцидентности.

Значки представляют собой наблюдения, передаваемые хостом. Prism не делает выводов о корректности доказательства или актуальности зависимостей
по цвету, связи или успешной раскладке. Разделяйте независимые измерения, например
`Judgment verified` и `Review dependencies`, и сохраняйте точную идентичность наблюдения в инспекторе.

Используйте `useKnowledgeNavigation` из `@omnitron-dev/prism/components/knowledge-graph`
при навигации по вложенным окрестностям (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), чтобы фокус и границы повторяющихся
портов оставались предсказуемыми при переходах между графами. Тот же подпуть экспортирует
утилиты модели графа `validateKnowledgeGraph`, `projectKnowledgeGraph`,
`incidenceGraph` и `defaultKnowledgeGraphLabels` для валидации и проецирования
ограниченных представлений вне React.

## Совместное редактирование, черновики и процессы рецензирования {#collaborative-editing-and-reviews}

В паре с [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) модуль
`@omnitron-dev/prism/components/research-editor` предоставляет комплексные
примитивы для совместного редактирования и рецензирования публикаций:

- **Совместная работа в реальном времени и офлайн-черновики:** `CollaborativeResearchEditor`
  оборачивает `ResearchEditor` с помощью `ResearchCollaboration` и
  `createNetronResearchTransport`, обеспечивая потоковую передачу правок диапазонов,
  выделений участников (`ResearchPeerSelection`), историю версий (`ResearchHistoryTransport`)
  и разрешение конфликтов на уровне областей (`ResearchMergePlan`), а также надёжное
  сохранение офлайн-черновиков через `openResearchDraft` и `listResearchDrafts`
  (с генерацией ошибок `ResearchDraftConflictError` или `ResearchDraftRevokedError` при
  конкурентных или отозванных сессиях).
- **Крупные статьи, диаграммы, сравнения и визуальная математика:** `createResearchArticle` /
  `createResearchArticleAsync` индексируют объёмные научные рукописи в страницы с привязкой
  к позициям в исходном тексте (`ResearchArticle`, `ResearchComparison` — с поддержкой
  `initialChangeIndex`, управляемого `changeIndex` / `onChangeIndexChange(index, change)`
  и `renderChangeActions(change, index)` — автономный `ResearchDiagram` с параметром
  `embeddedMedia?: 'inline' | 'text'`, позволяющим использовать строго текстовые блок-схемы
  до загрузки Mermaid при сохранении остальных движков в виде блоков исходного кода,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; при передаче
  `signal` в `createResearchArticleAsync` функция уступает выполнение на микрозадачу
  перед первым синхронным разбором, чтобы устаревшие правки в рамках того же цикла не
  выполняли лишнюю работу, и немедленно очищает свой таймер при отмене), в то время как
  `ResearchEditor` поддерживает сквозное редактирование по страницам статьи,
  реструктуризацию таблиц в TipTap и сохранение черновиков формул при переиндексации.
- **Обсуждения, предложения и рабочие процессы (типы конфигурации и транспорта):**
  TypeScript-интерфейсы `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow` и `ResearchNotifications` (экспортируемые только как типы и
  передаваемые через пропсы в `CollaborativeResearchEditor`) связывают привязанные
  к фрагментам ветки обсуждений, `@`-упоминания, предлагаемые изменения и многоэтапные
  состояния согласования с RPC-транспортами Titan-Lumen.
- **Маршруты рецензирования, аналитика и входящие уведомления:** `ResearchRouteBuilder`
  позволяет редактировать условные вложенные маршруты согласования и этапы рецензирования
  (`createResearchRoute`, `researchRouteError`); `ResearchReviewDashboard` и
  `ResearchReviewInsights` фильтруют активные окна рецензирования (ограничивая число
  одновременных загрузок страниц до не более чем 2 за визит и объединяя завершающие
  обновления), обеспечивают переход от столбцов трендов к соответствующим документам и
  экспортируют авторизованные отчёты в форматах CSV/JSON (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` и `ResearchInbox` отображают
  персональные входящие элементы и синхронизируют уведомления о прочтении через Netron.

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
