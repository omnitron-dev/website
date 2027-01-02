---
sidebar_position: 12
id: "ru/frontend/prism/research"
slug: "/ru/docs/frontend/prism/research"
title: "Исследовательские рабочие пространства"
description: "Научные документы, блочное редактирование и типизированные графы знаний с общей темой MUI."
locale: "ru"
canonicalId: "frontend/prism/research"
canonicalSha256: "c946942a2327718a"
---

# Исследовательские рабочие пространства {#research-workspaces}

Prism предоставляет независимо компонуемые компоненты для исследовательских приложений:

| Компонент | Импорт | Назначение |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Отрисовка Markdown, формул, автономных диаграмм Mermaid (`embeddedMedia="text"` со строгим белым списком текстовых блок-схем), индексированных многостраничных статей, постраничных сравнений (с управляемой и неуправляемой навигацией по изменениям и `renderChangeActions`), а также цитат с точным сопоставлением с исходным текстом (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Редактирование научных блоков, таблиц и визуальных формул LaTeX с совместной работой в реальном времени через Netron (`ResearchCollaboration`, `createNetronResearchTransport`), надёжными офлайн-черновиками (`openResearchDraft`, `listResearchDrafts`), историей версий, привязанными обсуждениями и предложениями |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter` | `@omnitron-dev/prism/components/research-editor` | Проектирование условных многоэтапных маршрутов рецензирования (`createResearchRoute`, `researchRouteError`), анализ показателей и трендов рецензирования (`exportReviewOverview`, `researchReviewMetrics`), а также отображение персональных уведомлений входящих сообщений под управлением не-UI контроллера `ResearchInbox` (`new ResearchInbox(transport)`) |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Просмотр сущностей, типизированных связей и вложенных окрестностей с навигацией, сохраняющей фокус, и ограниченными портами |

Импортируйте соответствующий подпуть `styles.css` для каждого компонента. Отображайте их
в рамках темы Prism вашего приложения. Кнопки, поля поиска, диалоги вставки и меню
блоков используют MUI, поэтому переопределения компонентов и настройки локали
приложения действуют и внутри рабочего пространства.

`parseResearchMarkdown` распознаёт строчные и блочные формулы без загрузки
рендерера формул. Передайте `sourceProfile="docusaurus"` в `ResearchDocument` или
`parseResearchMarkdown` при отображении документов, которые объявляют явные
якоря заголовков `{#id}`, ссылки с пространствами имён `#fragment` и выноски в стиле Docusaurus
(`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вложенные выноски через
дополнительные двоеточия у внешней пары, буквальные непарные открывающие маркеры с ограничениями
глубины, применяемыми до выравнивания, нетронутые ограждения внутри кода/формул/сырого HTML,
а также выноски сразу после завершённого HTML-комментария или простого парного `<div>`; сложные
HTML-блоки требуют пустой строки; профиль по умолчанию `'research'` обрабатывает заголовки
буквально). Средство чтения и редактор выполняют отрисовку через объявленную в Prism
зависимость KaTeX; токенизатор Markdown поставляется в составе Prism. Потребителям не нужно
переопределять вторую версию рендерера. Диаграммы центрируются вплоть до своей естественной
ширины и на узких экранах уменьшаются до 75% перед появлением горизонтальной прокрутки;
пользовательские рендереры могут использовать такой же расчёт размеров через `diagramMediaStyle(viewBox, fit)` и
`useDiagramFontRevision(fontFamily)` из `@omnitron-dev/prism/components/doc-layout`.

## Единая визуальная система {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ru" />

Цвета берутся из `theme.palette`; радиусы скругления редактора и графа берутся из
`theme.shape.borderRadius`. Переопределяйте их через
[тему Prism](./theme.md), а не добавляйте глобальный CSS для `button` или `input`.
Научные компоненты также предоставляют две наследуемые CSS-переменные:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Первая управляет структурными границами. Вторая управляет фокусом клавиатуры
и индикатором вставки в редакторе. Выделение меняет цвет без смещения
макета. Узлы, элементы управления, рёбра React Flow и индекс с поддержкой поиска наследуют
ту же палитру. Нативные элементы управления холстом остаются ограниченными областью графа.

`className` и `sx` позволяют настраивать композицию для каждого экземпляра. Метки графа и редактора
настраиваются; передайте объект `labels` для локализации их элементов управления. Слот
`renderDetails` графа может содержать сведения о версиях и проверке, специфичные для приложения,
не связывая Prism с бэкендом этого приложения.

## Разделение семантики документа и графа знаний {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ru" />

`ResearchEditor` принимает `initialSource`. Его обратный вызов `onChange` передаёт
`ResearchSnapshot`; вызовите `getSource()`, чтобы получить точный текущий исходный текст.
Императивный метод `ResearchEditorHandle.getSnapshot()` считывает то же состояние,
включая последнюю доставленную транзакцию. Если фильтр ProseMirror отклоняет
транзакцию редактирования документа, исходного текста блока или ссылки, редактор вызывает
`source_rejected` и оставляет диалог редактирования открытым, сохраняя введённые пользователем
данные. При загрузке другой редакции замените ключ React
либо явно согласуйте существующий черновик перед его заменой.
`readOnly` отключает редактирование непосредственно на самой поверхности contenteditable.

Зарегистрированные научные виджеты используют явные записи типа и версии. Документ
не может авторизовать новые исполняемые виджеты. Неподдерживаемые исходные блоки
сохраняются, а изменение реестра виджетов хоста не приводит к сбросу черновика.

`KnowledgeGraph` принимает `KnowledgeGraphData` со стабильными идентификаторами сущностей и связей.
Связи имеют упорядоченные входные и выходные порты: они не сводятся
к произвольным попарным рёбрам. Компонент проверяет ссылки перед
проекцией и ограничивает отображаемую окрестность с помощью `visibleBudget`.
Пропущенные связи подсчитываются явно. Перетаскивание изменяет визуальные координаты
через `onLayoutChange`; оно не изменяет саму связь знаний.

Роли рёбер измеряются и размещаются совместно, с непересекающимися рамками меток,
которые также не заходят на границы узлов. Пунктирные выноски сохраняют привязку к смещённым
меткам; повторяющиеся роли никогда не объединяются. `edgeLabelGap` и `edgeLabelMaxWidth`
настраивают отступы и перенос строк. Подгонка по области просмотра включает область меток. Нажатие
на линию выбирает связь; перетаскивание по-прежнему изменяет только координаты.
Разворачивание графа открывает полноэкранный диалог, доступное имя которого берётся из
видимого заголовка графа (`labels.title`), а нажатие Escape или кнопки сворачивания
возвращает фокус клавиатуры на встроенную кнопку разворачивания (`labels.expand` /
`labels.collapse`).

Хост отвечает за сохранение данных, права доступа, выбор версий и проверку доказательств.
Визуальное выделение или отрисованная формула не являются сертификатом доказательства. Передавайте
статус проверки и диагностику от хоста через `renderDetails` и
обычные компоненты Prism.

## Формулы на месте {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ru" />

Строчные и выключные формулы открываются непосредственно внутри документа. Нажмите на формулу или
перейдите в соседнюю строчную формулу клавишей со стрелкой. `Ctrl/Command + Shift + M`
вставляет строчную формулу. `Escape` или `Enter` возвращает в документ;
`Shift + Enter` остаётся доступным для MathLive. Граничные стрелки выводят курсор из
формулы. Выключная формула без достижимого текстового соседа создаёт один
редактируемый абзац при выходе. Правки формул участвуют в истории
отмены и повтора документа, включая правки из поля исходного текста LaTeX.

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
MathLive. MathLive использует общую для всего документа локаль и виртуальную клавиатуру. Редакторы на
одной странице должны использовать общую локаль приложения. Хост может настраивать макросы,
строчные сокращения и привязки клавиш через `math.options`. Это начальные,
доверенные параметры: для их замены перемонтируйте поле ввода. Импортированный текст документа
никогда не задаёт исполняемую конфигурацию.

`MathInput` также можно использовать самостоятельно. Передайте управляемые `value` и
`onChange`; возврат `false` синхронно отклоняет правку. `onExit` возвращает
фокус хосту, а `onHistory` делегирует отмену и повтор его истории
транзакций. `readOnly`, метки и значение остаются реактивными. Хост отвечает за хранение
черновиков и разрешение конфликтов.

В качестве визуального движка используется [MathLive](https://mathlive.io/mathfield/guides/integration/),
загружаемый при первом редактировании. Шрифты включены в сборку локально; компонент не загружает
ресурсы с CDN, звуковые файлы или вычислительный движок. Элементы управления MUI и цвета клавиатуры
наследуют тему Prism. Санитайзер сохраняет математическую вёрстку, редактируемый
приёмник ввода и локальные иконки SVG, удаляя при этом активную разметку и ссылки на внешние
ресурсы. Если загрузка визуального режима не удаётся, поле исходного текста LaTeX остаётся работоспособным.

Незатронутый блок сохраняет свой точный исходный текст, включая переводы строк. Отредактированный
блок сериализуется в Markdown/LaTeX; соседние незатронутые блоки остаются
побайтово идентичными. Неподдерживаемые математические метаданные остаются в блочном редакторе с сохранением
исходного кода. Пустой визуальный слот явно сохраняется как `\placeholder{}`. Синтаксические
ошибки остаются видимыми вместе со своим исходным кодом. Ограничения ввода и документа атомарно отклоняют
изменение, а не сохраняют усечённое выражение.

Это редактирование нотации. Оно не устанавливает математическую эквивалентность,
не проверяет доказательство и не выдаёт сертификат; эти операции относятся к службе
верификации хоста. Ограничения длины не задают временных рамок для произвольного
LaTeX или доверенных пользовательских макросов.

### Бейджи наблюдений в графах знаний {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` и `KnowledgeRelation` принимают необязательное поле `badges: readonly KnowledgeBadge[]`.
Каждый бейдж содержит `label` и необязательный `tone` из MUI (`default`, `info`, `success`, `warning`, `error`).
На холсте и в индексе отображаются одинаковые переносимые чипы MUI; текст бейджей участвует в поиске по индексу.
Обновление наблюдений сохраняет идентичность объектов, выделение и структуру инцидентности.

Бейджи представляют собой наблюдения, передаваемые хостом. Prism не выводит корректность доказательства или актуальность зависимостей
из цвета, связи или успешной раскладки. Разделяйте независимые измерения, например
`Judgment verified` и `Review dependencies`, и сохраняйте точный идентификатор наблюдения в инспекторе.

Используйте `useKnowledgeNavigation` из `@omnitron-dev/prism/components/knowledge-graph`
при навигации по вложенным окрестностям (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), чтобы фокус и границы повторяющихся
портов оставались предсказуемыми при переходах между графами. Этот же подпуть экспортирует
утилиты модели графа `validateKnowledgeGraph`, `projectKnowledgeGraph`,
`incidenceGraph` и `defaultKnowledgeGraphLabels` для валидации и проецирования
ограниченных представлений вне React.

## Совместное редактирование, черновики и рабочие процессы рецензирования {#collaborative-editing-and-reviews}

В паре с [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) модуль
`@omnitron-dev/prism/components/research-editor` предоставляет сквозные
примитивы для совместного редактирования и рецензирования публикаций:

- **Совместная работа в реальном времени и автономные черновики:** `CollaborativeResearchEditor` оборачивает
  `ResearchEditor` с помощью `ResearchCollaboration` и
  `createNetronResearchTransport`, передавая в потоковом режиме правки диапазонов, выделения участников
  (`ResearchPeerSelection`), историю ревизий (`ResearchHistoryTransport`) и
  разрешение конфликтов на уровне областей (`ResearchMergePlan`), а также сохраняя
  надёжные автономные черновики через `openResearchDraft` и `listResearchDrafts`
  (с выбросом `ResearchDraftConflictError` или `ResearchDraftRevokedError` при
  конкурентных или отозванных сессиях).
- **Крупные статьи, диаграммы, сравнения и визуальная математика:** `createResearchArticle` /
  `createResearchArticleAsync` индексируют крупные научные рукописи в
  страницы с привязкой к позициям исходного текста (`ResearchArticle`, `ResearchComparison` — с поддержкой
  `initialChangeIndex`, управляемого `changeIndex` / `onChangeIndexChange(index, change)`
  и `renderChangeActions(change, index)` — автономный `ResearchDiagram` с параметром
  `embeddedMedia?: 'inline' | 'text'`, позволяющим отображать строго текстовые блок-схемы до
  загрузки Mermaid и сохраняющим движки, отличные от Mermaid, в виде блоков исходного кода,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; если в
  `createResearchArticleAsync` передан `signal`, функция уступает микрозадачу
  перед первым синхронным разбором, чтобы вытесненные правки в том же витке не выполняли лишнюю работу, и
  немедленно сбрасывает таймер при отмене), в то время как `ResearchEditor` поддерживает редактирование
  между страницами статьи, реструктуризацию таблиц в TipTap и сохранение черновиков
  уравнений при повторной индексации.
- **Обсуждения, предложения и рабочие процессы (типы конфигурации и транспорта):**
  TypeScript-интерфейсы `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow` и `ResearchNotifications` (экспортируемые только как типы и передаваемые в качестве
  пропсов в `CollaborativeResearchEditor`) связывают ветки обсуждений, привязанные к фрагментам текста,
  `@`-упоминания, предлагаемые правки и многоэтапные состояния согласования с
  RPC-транспортами Titan-Lumen.
- **Маршруты рецензирования, аналитика и входящие уведомления:** `ResearchRouteBuilder` редактирует условные
  вложенные маршруты согласования и этапы рецензентов (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` и `ResearchReviewInsights`
  фильтруют активные окна рецензирования (ограничивая число одновременных загрузок страниц максимум двумя за
  визит и объединяя последующие обновления), переходят со столбцов трендов к соответствующим
  документам и экспортируют авторизованные отчёты в форматах CSV/JSON (`exportReviewOverview`,
  `researchReviewMetrics`); `<ResearchNotificationCenter inbox={...} />` отображает
  персональные входящие элементы под управлением не-UI класса-контроллера `ResearchInbox`
  (`new ResearchInbox(transport)`), который синхронизирует уведомления о прочтении по Netron.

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
  ResearchDraftRevokedError,
  createResearchRoute,
  type ResearchDraft,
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
  const store = await openResearchDraft(scope);
  try {
    return await store.load();
  } catch (err) {
    if (err instanceof ResearchDraftRevokedError) return null;
    throw err;
  } finally {
    store.close();
  }
}

export async function saveOfflineDraft(scope: ResearchDraftScope, draft: ResearchDraft) {
  const store = await openResearchDraft(scope);
  try {
    await store.save(draft);
    return true;
  } catch (err) {
    if (err instanceof ResearchDraftConflictError || err instanceof ResearchDraftRevokedError) {
      return false;
    }
    throw err;
  } finally {
    store.close();
  }
}
```
