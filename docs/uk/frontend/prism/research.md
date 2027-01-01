---
sidebar_position: 12
id: "uk/frontend/prism/research"
slug: "/uk/docs/frontend/prism/research"
title: "Дослідницькі робочі простори"
description: "Наукові документи, блокове редагування та типізовані графи знань зі спільною темою MUI."
locale: "uk"
canonicalId: "frontend/prism/research"
canonicalSha256: "b50b74936782df5c"
---

# Дослідницькі робочі простори {#research-workspaces}

Prism надає незалежно компоновані компоненти для дослідницьких застосунків:

| Компонент | Імпорт | Призначення |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Відображення Markdown, рівнянь, окремих діаграм Mermaid (`embeddedMedia="text"` — суворий список дозволених текстових блок-схем), індексованих багатосторінкових статей, посторінкових порівнянь (із керованою та некерованою навігацією змінами й `renderChangeActions`) та цитат із точною прив'язкою до джерела (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Редагування наукових блоків, таблиць і візуальних рівнянь LaTeX зі спільною роботою в реальному часі через Netron (`ResearchCollaboration`, `createNetronResearchTransport`), надійними офлайн-чернетками (`openResearchDraft`, `listResearchDrafts`), історією версій, прив'язаними обговореннями та пропозиціями |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Проєктування умовних багатоетапних маршрутів рецензування (`createResearchRoute`, `researchRouteError`), аналіз аналітики та тенденцій рецензування (`exportReviewOverview`, `researchReviewMetrics`) і керування сповіщеннями в особистій скриньці вхідних |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Дослідження сутностей, типізованих зв'язків і вкладених околів зі збереженням фокуса під час навігації та обмеженими портами |

Імпортуйте відповідний підшлях `styles.css` для кожного компонента. Відображайте їх
у межах теми Prism вашого застосунку. Кнопки, поля пошуку, діалоги вставлення та
меню блоків використовують MUI, тому перевизначення компонентів і налаштування
локалі застосунку діють також і всередині робочого простору.

`parseResearchMarkdown` розпізнає рядкові та блокові рівняння без завантаження
рендерера рівнянь. Передавайте `sourceProfile="docusaurus"` до `ResearchDocument`
або `parseResearchMarkdown`, коли відображаєте документи, що містять явні якорі
заголовків `{#id}`, посилання `#fragment` із простором імен та виноски в стилі
Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вкладені
виноски через додаткові двокрапки у зовнішній парі, літеральні непарні відкривальні
маркери з обмеженням глибини, що застосовується перед вирівнюванням, непорушні
обмежувачі всередині коду, математики чи сирого HTML, а також виноски безпосередньо
після завершеного HTML-коментаря або простого парного `<div>`; складні HTML-блоки
потребують порожнього рядка; типовий профіль `'research'` трактує заголовки
буквально). Засіб перегляду та редактор виконують рендеринг через оголошену
залежність KaTeX у Prism; токенізатор Markdown постачається разом із Prism.
Споживачам не потрібно перевизначати другу версію рендерера. Діаграми центруються
до своєї природної ширини та стискаються до 75% на вузьких екранах перед увімкненням
горизонтального прокручування; користувацькі рендерери можуть використовувати ті
самі правила розмірів через `diagramMediaStyle(viewBox, fit)` та
`useDiagramFontRevision(fontFamily)` з `@omnitron-dev/prism/components/doc-layout`.

## Єдина візуальна система {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="uk" />

Кольори беруться з `theme.palette`, а радіуси заокруглення редактора й графа — з
`theme.shape.borderRadius`. Перевизначайте їх через
[тему Prism](./theme.md), замість того щоб додавати глобальні CSS-правила для
`button` або `input`. Наукові компоненти також надають дві успадковувані CSS-змінні:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Перша керує структурними межами. Друга відповідає за фокус клавіатури та
індикатор вставлення в редакторі. Виділення змінює колір без зміщення макета.
Вузли React Flow, елементи керування, ребра та пошуковий індекс успадковують
ту саму палітру. Нативні елементи керування полотном залишаються обмеженими областю графа.

`className` і `sx` дозволяють виконувати композицію для кожного окремого
екземпляра. Підписи графа та редактора можна налаштовувати; передайте об'єкт
`labels`, щоб локалізувати їхні елементи керування. Слот `renderDetails` графа
може містити специфічну для застосунку інформацію про версію та верифікацію без
жорсткої прив'язки Prism до бекенду цього застосунку.

## Розділяйте семантику документа та знань {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="uk" />

`ResearchEditor` приймає `initialSource`. Його функція зворотного виклику
`onChange` передає `ResearchSnapshot`; викличте `getSource()`, щоб отримати
точний поточний вихідний текст. Імперативний метод
`ResearchEditorHandle.getSnapshot()` зчитує той самий стан, включно з останньою
доставленою транзакцією. Якщо фільтр ProseMirror відхиляє транзакцію редагування
документа, вихідного коду блока або посилання, редактор генерує подію
`source_rejected` і залишає діалогове вікно редагування відкритим зі збереженим
введенням користувача. Замінюйте React-ключ під час завантаження іншої редакції
або явно узгоджуйте наявну чернетку перед її заміною. `readOnly` вимикає
редагування безпосередньо на самій поверхні contenteditable.

Зареєстровані наукові віджети використовують явні записи типу та версії.
Документ не може авторизувати нові виконувані віджети. Непідтримувані вихідні
блоки зберігаються, а зміна реєстру віджетів хоста не призводить до втрати чернетки.

`KnowledgeGraph` приймає `KnowledgeGraphData` зі стабільними ідентифікаторами
сутностей і зв'язків. Зв'язки мають упорядковані вхідні та вихідні порти: вони не
сплющуються у довільні попарні ребра. Компонент валідує посилання перед проєкцією
та обмежує відображуваний окіл параметром `visibleBudget`. Пропущені зв'язки
підраховуються явно. Перетягування змінює візуальні координати через
`onLayoutChange`, але не змінює сам зв'язок знань.

Ролі ребер вимірюються та розміщуються разом, із прямокутниками підписів, що не
перекриваються та оминають межі вузлів. Пунктирні виносні лінії зберігають
зв'язок зі зміщеними підписами; повторювані ролі ніколи не об'єднуються.
`edgeLabelGap` і `edgeLabelMaxWidth` налаштовують інтервали та перенесення
тексту. Масштабування за розміром області перегляду враховує межі підписів.
Клацання по лінії вибирає зв'язок; перетягування й надалі змінює лише координати.
Розгортання графа відкриває повноекранне діалогове вікно, доступна назва якого
береться з видимого заголовка графа (`labels.title`), а натискання Escape або
кнопки згортання повертає фокус клавіатури до вбудованої кнопки розгортання
(`labels.expand` / `labels.collapse`).

Хост володіє збереженням даних, дозволами, вибором версій і перевіркою доведень.
Візуальне виділення або відрендерене рівняння не є сертифікатом доведення.
Передавайте статус верифікації та діагностику з хоста через `renderDetails` і
звичайні компоненти Prism.

## Рівняння безпосередньо в тексті {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="uk" />

Рядкові та блокові рівняння відкриваються безпосередньо всередині документа.
Клацніть рівняння або увійдіть у сусіднє рядкове рівняння клавішею зі стрілкою.
Комбінація `Ctrl/Command + Shift + M` вставляє рядкове рівняння. `Escape` або
`Enter` повертають до документа; `Shift + Enter` залишається доступною для
MathLive. Граничні стрілки виводять курсор за межі формули. Блокове рівняння без
досяжного текстового сусіда створює під час виходу один редагований абзац.
Редагування формул беруть участь в історії скасування та повтору документа,
включно зі змінами з поля вихідного коду LaTeX.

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

`math.labels` локалізує елементи керування хоста; `math.locale` вибирає локаль
MathLive. MathLive використовує спільну для всього документа локаль і віртуальну
клавіатуру. Редактори на одній сторінці повинні спільно використовувати локаль
застосунку. Хост може налаштовувати макроси, рядкові скорочення та прив'язки
клавіш через `math.options`. Це початкові, довірені налаштування: щоб замінити
їх, повторно змонтуйте поле введення. Імпортований текст документа ніколи не
надає виконуваної конфігурації.

`MathInput` також можна використовувати незалежно. Передайте керовані `value` та
`onChange`; повернення `false` синхронно відхиляє редагування. `onExit` повертає
фокус хосту, а `onHistory` делегує скасування та повторення його історії
транзакцій. `readOnly`, підписи та значення залишаються реактивними. Хост
відповідає за зберігання чернеток і розв'язання конфліктів.

Візуальним рушієм виступає [MathLive](https://mathlive.io/mathfield/guides/integration/),
який завантажується під час першого редагування. Шрифти постачаються локально в
бандлі; компонент не завантажує ресурси з CDN, звукові файли чи обчислювальний
рушій. Елементи керування MUI та кольори клавіатури успадковують тему Prism.
Санітайзер зберігає математичну розмітку, приймач редагованого введення та
локальні SVG-іконки, видаляючи при цьому активну розмітку й посилання на зовнішні
ресурси. Якщо візуальне завантаження зазнає невдачі, поле вихідного коду LaTeX
залишається працездатним.

Неторкнутий блок зберігає свій точний вихідний текст, включно із символами кінця
рядка. Відредагований блок серіалізується як Markdown/LaTeX; сусідні неторкнуті
блоки залишаються побайтово ідентичними. Непідтримувані математичні метадані
залишаються в блоковому редакторі зі збереженням вихідного коду. Порожній
візуальний слот явно зберігається як `\placeholder{}`. Синтаксичні помилки
залишаються видимими разом зі своїм вихідним текстом. Обмеження введення та
документа відхиляють зміну атомарно, а не зберігають обрізаний вираз.

Це редагування нотації. Воно не встановлює математичну еквівалентність, не
валідує доведення й не надає сертифікат; ці операції належать сервісу
верифікації хоста. Обмеження довжини не встановлюють часових меж для довільного
LaTeX або довірених макросів, визначених користувачем.

### Значки спостережень у графах знань {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` і `KnowledgeRelation` приймають необов'язковий параметр `badges: readonly KnowledgeBadge[]`.
Кожен значок має `label` і необов'язковий `tone` MUI (`default`, `info`, `success`, `warning`, `error`).
Полотно та індекс відображають однакові чипи MUI з перенесенням рядків; текст значків бере участь у пошуку по індексу.
Оновлення спостережень зберігає ідентичність об'єкта, виділення та структуру інцидентності.

Значки є спостереженнями, які надає хост. Prism не робить висновків про коректність
доведення чи актуальність залежностей на основі кольору, зв'язку або успішного
розташування. Зберігайте незалежні виміри окремо, наприклад
`Judgment verified` і `Review dependencies`, та зберігайте точну ідентичність спостереження в інспекторі.

Використовуйте `useKnowledgeNavigation` з `@omnitron-dev/prism/components/knowledge-graph`
під час навігації вкладеними околами (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), щоб фокус і межі
повторюваних портів залишалися передбачуваними під час переходів між графами.
Цей самий підшлях експортує утиліти моделі графа `validateKnowledgeGraph`,
`projectKnowledgeGraph`, `incidenceGraph` і `defaultKnowledgeGraphLabels` для
валідації та проєктування обмежених подань поза межами React.

## Спільне редагування, чернетки та процеси рецензування {#collaborative-editing-and-reviews}

У поєднанні з [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) модуль
`@omnitron-dev/prism/components/research-editor` надає наскрізні примітиви для
спільного редагування та рецензування публікацій:

- **Спільна робота в реальному часі та офлайн-чернетки:** `CollaborativeResearchEditor`
  обгортає `ResearchEditor` за допомогою `ResearchCollaboration` та
  `createNetronResearchTransport`, передаючи в потоковому режимі правки діапазонів,
  виділення інших учасників (`ResearchPeerSelection`), історію ревізій
  (`ResearchHistoryTransport`) і розв'язання конфліктів на рівні регіонів
  (`ResearchMergePlan`), водночас зберігаючи надійні офлайн-чернетки через
  `openResearchDraft` і `listResearchDrafts` (викидаючи
  `ResearchDraftConflictError` або `ResearchDraftRevokedError` у разі
  паралельних чи відкликаних сесій).
- **Великі статті, діаграми, порівняння та візуальна математика:**
  `createResearchArticle` / `createResearchArticleAsync` індексують великі
  наукові рукописи на сторінки з прив'язкою до позицій у вихідному тексті
  (`ResearchArticle`, `ResearchComparison` — із підтримкою `initialChangeIndex`,
  керованих `changeIndex` / `onChangeIndexChange(index, change)` і
  `renderChangeActions(change, index)` — автономний `ResearchDiagram` з
  `embeddedMedia?: 'inline' | 'text'`, що дозволяє суворо текстові блок-схеми до
  завантаження Mermaid, залишаючи рушії, відмінні від Mermaid, у вигляді блоків
  вихідного коду, `createResearchQuoteMapper`, `researchArticleLimits`,
  `researchLimits`; якщо до `createResearchArticleAsync` передано `signal`, вона
  передає керування через мікрозадачу перед першим синхронним розбором, щоб
  замінені в межах того самого циклу правки пропускали зайву роботу, і негайно
  очищує свій таймер при скасуванні), тоді як `ResearchEditor` підтримує
  редагування між сторінками статті, реструктуризацію таблиць у TipTap та
  збереження чернеток рівнянь під час повторного індексування.
- **Обговорення, пропозиції та робочі процеси:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` та `ResearchNotifications`
  підключають прив'язані до фрагментів тексту гілки обговорень, `@`-згадування,
  запропоновані зміни та багатоетапні стани затвердження до RPC-транспортів
  Titan-Lumen.
- **Маршрути рецензування, аналітика та вхідні повідомлення:**
  `ResearchRouteBuilder` редагує умовні вкладені маршрути затвердження та етапи
  рецензування (`createResearchRoute`, `researchRouteError`);
  `ResearchReviewDashboard` та `ResearchReviewInsights` фільтрують активні
  вікна рецензування (обмежуючи кількість одночасних завантажень сторінок
  щонайбільше 2 за одне відвідування та об'єднуючи наступні оновлення),
  здійснюють навігацію зі стовпців трендів до відповідних документів та
  експортують авторизовані звіти CSV/JSON (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` і `ResearchInbox`
  відображають особисті вхідні елементи та синхронізують підтвердження
  прочитання через Netron.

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
