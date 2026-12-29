---
sidebar_position: 12
id: "uk/frontend/prism/research"
slug: "/uk/docs/frontend/prism/research"
title: "Дослідницькі робочі простори"
description: "Наукові документи, блокове редагування та типізовані графи знань зі спільною темою MUI."
locale: "uk"
canonicalId: "frontend/prism/research"
canonicalSha256: "863dc2edd69d375b"
---

# Дослідницькі робочі простори {#research-workspaces}

Prism надає незалежно компоновані компоненти для дослідницьких застосунків:

| Компонент | Імпорт | Відповідальність |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Відображення Markdown, рівнянь, діаграм, індексованих багатосторінкових статей, посторінкових порівнянь і точних цитат із прив'язкою до джерела (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Редагування наукових блоків, таблиць і візуальних рівнянь LaTeX зі спільною роботою в реальному часі через Netron (`ResearchCollaboration`, `createNetronResearchTransport`), надійними офлайн-чернетками (`openResearchDraft`, `listResearchDrafts`), історією ревізій, прив'язаними обговореннями та пропозиціями |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Проєктування умовних багатоетапних маршрутів рецензування (`createResearchRoute`, `researchRouteError`), перегляд аналітики й трендів рецензування (`exportReviewOverview`, `researchReviewMetrics`) та керування особистими сповіщеннями у вхідних |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Інспектування сутностей, типізованих зв'язків і вкладених околів із навігацією, що зберігає фокус, та обмеженими портами |

Імпортуйте відповідний підшлях `styles.css` для кожного компонента. Відображайте їх у межах теми Prism вашого застосунку. Кнопки, поля пошуку, діалоги вставки та меню блоків використовують MUI, тому перевизначення компонентів застосунку й налаштування локалі також діють усередині робочого простору.

`parseResearchMarkdown` розпізнає вбудовані та блокові рівняння без завантаження рендерера рівнянь. Передавайте `sourceProfile="docusaurus"` у `ResearchDocument` або `parseResearchMarkdown` під час відображення документів, які оголошують явні якорі заголовків `{#id}`, посилання з просторами імен `#fragment` та виноски в стилі Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вкладені виноски через додаткові двокрапки у зовнішній парі, буквальні непарні відкривальні маркери з обмеженнями глибини, що застосовуються до вирівнювання, збережені обмежувачі всередині коду, математики чи сирого HTML, а також виноски безпосередньо після завершеного HTML-коментаря або простого парного `<div>`; для складних HTML-блоків потрібен порожній рядок; типовий профіль `'research'` обробляє заголовки буквально). Читач і редактор виконують рендеринг через оголошену в Prism залежність KaTeX; токенізатор Markdown постачається разом із Prism. Споживачам не потрібно перевизначати другу версію рендерера. Діаграми центруються до своєї природної ширини та зменшуються до 75% на вузьких екранах перед появою горизонтальної прокрутки; власні рендерери можуть використовувати той самий розрахунок розмірів через `diagramMediaStyle(viewBox, fit)` і `useDiagramFontRevision(fontFamily)` із `@omnitron-dev/prism/components/doc-layout`.

## Єдина візуальна система {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="uk" />

Кольори беруться з `theme.palette`; радіуси редактора та графа — з `theme.shape.borderRadius`. Перевизначайте їх через [тему Prism](./theme.md), а не додавайте глобальний CSS для `button` або `input`. Наукові компоненти також надають дві успадковувані CSS-змінні:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Перша керує структурними межами. Друга — клавіатурним фокусом та індикатором вставки в редакторі. Виділення змінює колір без зсуву макета. Вузли React Flow, елементи керування, ребра та індекс із пошуком успадковують ту саму палітру. Нативні елементи керування полотном залишаються обмеженими областю графа.

`className` і `sx` дають змогу налаштовувати композицію для кожного окремого екземпляра. Підписи графа та редактора можна конфігурувати; передайте об'єкт `labels`, щоб локалізувати їхні елементи керування. Слот `renderDetails` графа може містити специфічну для застосунку інформацію про ревізію та верифікацію без прив'язування Prism до бекенду цього застосунку.

## Розділяйте семантику документа та знань {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="uk" />

`ResearchEditor` приймає `initialSource`. Його зворотний виклик `onChange` передає `ResearchSnapshot`; викличте `getSource()`, щоб отримати точний поточний вихідний текст. Імперативний метод `ResearchEditorHandle.getSnapshot()` зчитує той самий стан, включно з останньою доставленою транзакцією. Якщо фільтр ProseMirror відхиляє транзакцію редагування документа, вихідного коду блока або посилання, редактор генерує подію `source_rejected` і залишає діалог редагування відкритим зі збереженим введенням користувача. Замінюйте React-ключ під час завантаження іншої редакції або явно узгоджуйте наявну чернетку перед її заміною. `readOnly` вимикає редагування безпосередньо на поверхні contenteditable.

Зареєстровані наукові віджети використовують явні записи типу та версії. Документ не може авторизувати нові виконувані віджети. Непідтримувані вихідні блоки зберігаються, а зміна реєстру віджетів хоста не призводить до втрати чернетки.

`KnowledgeGraph` приймає `KnowledgeGraphData` зі стабільними ідентифікаторами сутностей і зв'язків. Зв'язки мають упорядковані вхідні та вихідні порти: вони не сплющуються у довільні попарні ребра. Компонент перевіряє посилання перед проєкцією та обмежує відображуваний окіл параметром `visibleBudget`. Пропущені зв'язки підраховуються явно. Перетягування змінює візуальні координати через `onLayoutChange`; воно не змінює сам зв'язок знань.

Ролі ребер вимірюються та розміщуються разом, із блоками підписів, що не перекриваються й оминають межі вузлів. Пунктирні виносні лінії зберігають зв'язок зі зміщеними підписами; повторювані ролі ніколи не об'єднуються. `edgeLabelGap` та `edgeLabelMaxWidth` налаштовують інтервали й перенесення тексту. Припасування до області перегляду враховує межі підписів. Клацання по лінії вибирає зв'язок; перетягування й надалі змінює лише координати. Розгортання графа відкриває повноекранний діалог, доступна назва якого береться з видимого заголовка графа (`labels.title`), а натискання Escape або кнопки згортання повертає клавіатурний фокус на вбудовану кнопку розгортання (`labels.expand` / `labels.collapse`).

Хост володіє збереженням, правами доступу, вибором ревізії та перевіркою доведень. Візуальне виділення або відрендерене рівняння не є сертифікатом доведення. Передавайте статус верифікації та діагностику з хоста через `renderDetails` і звичайні компоненти Prism.

## Рівняння безпосередньо в тексті {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="uk" />

Вбудовані та виключні рівняння відкриваються безпосередньо всередині документа. Клацніть на рівняння або перейдіть у сусіднє вбудоване рівняння клавішею зі стрілкою. `Ctrl/Command + Shift + M` вставляє вбудоване рівняння. `Escape` або `Enter` повертають до документа; `Shift + Enter` залишається доступним для MathLive. Граничні стрілки виводять навігацію за межі формули. Виключне рівняння без досяжного текстового сусіда створює один редагований абзац під час виходу. Редагування формул беруть участь в історії скасування й повторення документа, включно з правками з поля вихідного коду LaTeX.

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

`math.labels` локалізує елементи керування хоста; `math.locale` вибирає локаль MathLive. MathLive використовує спільні для всього документа локаль і віртуальну клавіатуру. Редактори на одній сторінці мають спільно використовувати локаль застосунку. Хост може налаштовувати макроси, вбудовані скорочення та прив'язки клавіш через `math.options`. Це початкові довірені налаштування: щоб замінити їх, перемонтуйте поле введення. Імпортований текст документа ніколи не надає виконуваної конфігурації.

`MathInput` також можна використовувати незалежно. Передайте контрольовані `value` та `onChange`; повернення `false` синхронно відхиляє редагування. `onExit` повертає фокус хосту, а `onHistory` делегує скасування та повторення його історії транзакцій. `readOnly`, підписи та значення залишаються реактивними. Хост відповідає за зберігання чернеток і розв'язання конфліктів.

Візуальним рушієм є [MathLive](https://mathlive.io/mathfield/guides/integration/), який завантажується під час першого редагування. Шрифти зібрані локально; компонент не завантажує ресурси з CDN, звукові файли чи обчислювальний рушій. Елементи керування MUI та кольори клавіатури успадковують тему Prism. Санітайзер зберігає математичну верстку, редагований приймач введення та локальні SVG-іконки, водночас видаляючи активну розмітку й посилання на зовнішні ресурси. Якщо візуальне завантаження не вдається, поле вихідного коду LaTeX залишається працездатним.

Неторкнутий блок зберігає свій точний вихідний код, включно з кінцями рядків. Відредагований блок серіалізується як Markdown/LaTeX; сусідні неторкнуті блоки залишаються побайтово ідентичними. Непідтримувані математичні метадані залишаються в блоковому редакторі, що зберігає вихідний код. Порожній візуальний слот явно зберігається як `\placeholder{}`. Синтаксичні помилки залишаються видимими разом із їхнім вихідним кодом. Обмеження введення та документа відхиляють зміну атомарно, а не зберігають обрізаний вираз.

Це редагування нотації. Воно не встановлює математичну еквівалентність, не перевіряє доведення та не видає сертифікат; ці операції належать сервісу верифікації хоста. Обмеження довжини не встановлюють часових рамок для довільного LaTeX або довірених макросів, визначених користувачем.

### Бейджі спостережень у графах знань {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` і `KnowledgeRelation` приймають необов'язкове поле `badges: readonly KnowledgeBadge[]`. Кожен бейдж має `label` і необов'язковий `tone` MUI (`default`, `info`, `success`, `warning`, `error`). Полотно й індекс відображають однакові чипи MUI з перенесенням рядків; текст бейджів бере участь у пошуку по індексу. Оновлення спостережень зберігає ідентичність об'єктів, виділення та структуру інцидентності.

Бейджі — це спостереження, надані хостом. Prism не робить висновків про коректність доведення чи актуальність залежностей за кольором, зв'язком або успішним розташуванням на макеті. Тримайте незалежні виміри окремо, наприклад `Judgment verified` і `Review dependencies`, та зберігайте точну ідентичність спостереження в інспекторі.

Використовуйте `useKnowledgeNavigation` із `@omnitron-dev/prism/components/knowledge-graph` під час навігації вкладеними околами (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), щоб фокус і межі повторюваних портів залишалися передбачуваними між переходами графа. Той самий підшлях експортує утиліти моделі графа `validateKnowledgeGraph`, `projectKnowledgeGraph`, `incidenceGraph` і `defaultKnowledgeGraphLabels` для валідації та проєктування обмежених подань поза React.

## Спільне редагування, чернетки та процеси рецензування {#collaborative-editing-and-reviews}

У поєднанні з [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) модуль
`@omnitron-dev/prism/components/research-editor` надає наскрізні примітиви для
спільного редагування та рецензування публікацій:

- **Спільна робота в реальному часі та офлайн-чернетки:** `CollaborativeResearchEditor`
  обгортає `ResearchEditor` компонентами `ResearchCollaboration` і
  `createNetronResearchTransport`, передаючи потік змін діапазонів, виділення
  інших учасників (`ResearchPeerSelection`), історію ревізій
  (`ResearchHistoryTransport`) та розв'язання конфліктів на рівні ділянок
  (`ResearchMergePlan`), водночас зберігаючи надійні офлайн-чернетки через
  `openResearchDraft` і `listResearchDrafts` (генеруючи
  `ResearchDraftConflictError` або `ResearchDraftRevokedError` у разі
  паралельних або відкликаних сесій).
- **Великі статті, таблиці та візуальна математика:** `createResearchArticle` /
  `createResearchArticleAsync` індексують великі наукові рукописи на сторінки з
  позиціонуванням у вихідному тексті (`ResearchArticle`, `ResearchComparison`,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; коли до
  `createResearchArticleAsync` передається `signal`, функція віддає керування на
  мікрозадачу перед першим синхронним розбором, щоб замінені правки в межах
  одного циклу подій не виконували зайвої роботи, і негайно очищає свій таймер
  у разі переривання), тоді як `ResearchEditor` підтримує редагування між
  сторінками статті, реструктуризацію таблиць у TipTap та збереження чернеток
  рівнянь під час переіндексації.
- **Обговорення, пропозиції та робочі процеси:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` і `ResearchNotifications` підключають
  прив'язані до фрагментів тексту гілки обговорень, `@`-згадки, запропоновані
  зміни та багатоетапні стани затвердження до RPC-транспортів Titan-Lumen.
- **Маршрути рецензування, аналітика та вхідні:** `ResearchRouteBuilder` редагує
  умовні вкладені маршрути затвердження та етапи рецензування
  (`createResearchRoute`, `researchRouteError`); `ResearchReviewDashboard` і
  `ResearchReviewInsights` фільтрують активні вікна рецензування (обмежуючи
  паралельне завантаження сторінок щонайбільше до 2 на одне відвідування та
  об'єднуючи наступні оновлення), здійснюють перехід зі стовпців трендів до
  відповідних документів та експортують авторизовані звіти у форматах CSV/JSON
  (`exportReviewOverview`, `researchReviewMetrics`);
  `ResearchNotificationCenter` і `ResearchInbox` відображають персональні
  вхідні елементи та синхронізують підтвердження прочитання через Netron.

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
