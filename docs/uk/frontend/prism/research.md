---
sidebar_position: 12
id: "uk/frontend/prism/research"
slug: "/uk/docs/frontend/prism/research"
title: "Дослідницькі робочі простори"
description: "Наукові документи, блокове редагування та типізовані графи знань зі спільною темою MUI."
locale: "uk"
canonicalId: "frontend/prism/research"
canonicalSha256: "e96c775f8eab0097"
---

# Дослідницькі робочі простори {#research-workspaces}

Prism надає незалежно компоновані компоненти для дослідницьких застосунків:

| Компонент | Імпорт | Призначення |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Рендеринг Markdown, рівнянь, окремих діаграм Mermaid (`embeddedMedia="text"` із суворим списком дозволених текстових блок-схем), індексованих багатосторінкових статей, посторінкових порівнянь (із керованою або некерованою навігацією змінами та `renderChangeActions`) і точних цитат із прив'язкою до джерела (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Редагування наукових блоків, таблиць і візуальних формул LaTeX зі спільною роботою в реальному часі через Netron (`ResearchCollaboration`, `createNetronResearchTransport`), надійними офлайн-чернетками (`openResearchDraft`, `listResearchDrafts`), історією ревізій, прив'язаними обговореннями та пропозиціями |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Проєктування умовних багатоетапних маршрутів рецензування (`createResearchRoute`, `researchRouteError`), перегляд аналітики й трендів рецензування (`exportReviewOverview`, `researchReviewMetrics`) та керування особистими сповіщеннями у вхідних |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Інспектування сутностей, типізованих зв'язків і вкладених околиць із навігацією, що зберігає фокус, та обмеженими портами |

Імпортуйте відповідний підшлях `styles.css` для кожного компонента. Виконуйте їх
рендеринг у межах теми Prism застосунку. Кнопки, поля пошуку, діалогові вікна
вставки та меню блоків використовують MUI, тому перевизначення компонентів
застосунку та налаштування локалі застосовуються також усередині робочого простору.

`parseResearchMarkdown` розпізнає рядкові та блокові рівняння без завантаження
рендерера рівнянь. Передайте `sourceProfile="docusaurus"` до `ResearchDocument`
або `parseResearchMarkdown`, коли рендерите документи, що оголошують явні якорі
заголовків `{#id}`, посилання з простором імен `#fragment` та виноски в стилі
Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вкладені
виноски через додаткові двокрапки у зовнішній парі, буквальні непарні відкривальні
маркери з обмеженням глибини, застосованим до зведення, цілісні огородження
всередині коду/математики/сирого HTML, а також виноски безпосередньо після
завершеного HTML-коментаря або простого парного `<div>`; складні HTML-блоки
потребують порожнього рядка; профіль за замовчуванням `'research'` трактує
заголовки буквально). Читач і редактор виконують рендеринг через оголошену
залежність KaTeX у Prism; токенізатор Markdown постачається разом із Prism.
Споживачам не потрібно перевизначати другу версію рендерера. Діаграми центруються
до своєї природної ширини й стискаються до 75% на вузьких екранах перед
горизонтальним прокручуванням; власні рендерери можуть використовувати те саме
масштабування через `diagramMediaStyle(viewBox, fit)` та
`useDiagramFontRevision(fontFamily)` з `@omnitron-dev/prism/components/doc-layout`.

## Єдина візуальна система {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="uk" />

Кольори надходять із `theme.palette`; радіуси редактора та графа — із
`theme.shape.borderRadius`. Перевизначайте їх через
[тему Prism](./theme.md), а не додаючи глобальний CSS для `button` або `input`.
Наукові компоненти також надають дві успадковані CSS-змінні:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Перша керує структурними межами. Друга керує клавіатурним фокусом та
індикатором вставки в редакторі. Виділення змінює колір без зміщення макета.
Вузли React Flow, елементи керування, ребра та індекс із можливістю пошуку
успадковують ту саму палітру. Нативні елементи керування полотном залишаються
обмеженими самим графом.

`className` та `sx` дають змогу налаштовувати композицію для кожного окремого
екземпляра. Мітки графа й редактора можна конфігурувати; передайте об'єкт
`labels`, щоб локалізувати їхні елементи керування. Слот графа `renderDetails`
може містити специфічну для застосунку інформацію про ревізію та верифікацію
без прив'язки Prism до бекенду цього застосунку.

## Відокремлюйте семантику документа від семантики знань {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="uk" />

`ResearchEditor` приймає `initialSource`. Його зворотний виклик `onChange`
передає `ResearchSnapshot`; викличте `getSource()`, щоб отримати точний поточний
вихідний текст. Імперативний `ResearchEditorHandle.getSnapshot()` зчитує той самий
стан, включно з останньою доставленою транзакцією. Якщо фільтр ProseMirror
відхиляє транзакцію редагування документа, вихідного коду блока або посилання,
редактор генерує `source_rejected` і залишає діалог редагування відкритим зі
збереженим введенням користувача. Замініть ключ React під час завантаження
іншої редакції або явно узгодьте наявну чернетку перед її заміною. `readOnly`
вимикає редагування безпосередньо на самій поверхні contenteditable.

Зареєстровані наукові віджети використовують явні записи типу/версії. Документ
не може авторизувати нові виконувані віджети. Непідтримувані блоки вихідного
коду зберігаються, а зміна реєстру віджетів хоста не призводить до втрати
чернетки.

`KnowledgeGraph` приймає `KnowledgeGraphData` зі стабільними ідентифікаторами
сутностей і зв'язків. Зв'язки мають упорядковані вхідні/вихідні порти: вони не
зводяться до довільних попарних ребер. Компонент валідує посилання перед
проєкцією та обмежує відображувану околицю за допомогою `visibleBudget`.
Пропущені зв'язки підраховуються явно. Перетягування змінює візуальні
координати через `onLayoutChange`; воно не змінює зв'язок знань.

Ролі ребер вимірюються й розміщуються разом, із неперекривними рамками
підписів, які також оминають межі вузлів. Пунктирні виносні лінії зберігають
прив'язку до зміщених підписів; повторювані ролі ніколи не об'єднуються.
`edgeLabelGap` і `edgeLabelMaxWidth` налаштовують відступи та перенесення
тексту. Масштабування під область перегляду враховує межі підписів. Клацання по
лінії вибирає зв'язок; перетягування й надалі змінює лише координати.
Розгортання графа відкриває повноекранне діалогове вікно, доступна назва якого
береться з видимого заголовка графа (`labels.title`), а натискання Escape або
Collapse повертає клавіатурний фокус на вбудовану кнопку розгортання
(`labels.expand` / `labels.collapse`).

Хост відповідає за збереження, права доступу, вибір ревізій і перевірку
доведень. Візуальне виділення або відрендерене рівняння не є сертифікатом
доведення. Передавайте статус верифікації та діагностику від хоста через
`renderDetails` і звичайні компоненти Prism.

## Рівняння на місці {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="uk" />

Рядкові та виключні рівняння відкриваються безпосередньо всередині документа.
Клацніть по рівнянню або перейдіть у сусіднє рядкове рівняння клавішею зі
стрілкою. `Ctrl/Command + Shift + M` вставляє рядкове рівняння. `Escape` або
`Enter` повертає до документа; `Shift + Enter` залишається доступним для
MathLive. Граничні стрілки виводять курсор за межі формули. Виключне рівняння
без досяжного текстового сусіда створює один редагований абзац при виході.
Редагування формул бере участь в історії скасування/повторення документа,
включно з правками з поля вихідного коду LaTeX.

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
клавіатуру. Редактори на одній сторінці повинні використовувати спільну локаль
застосунку. Хост може налаштовувати макроси, рядкові скорочення та комбінації
клавіш через `math.options`. Це початкові довірені налаштування: повторно
змонтуйте поле введення, щоб замінити їх. Імпортований текст документа ніколи
не надає виконуваної конфігурації.

`MathInput` також можна використовувати незалежно. Передайте керовані `value`
та `onChange`; повернення `false` синхронно відхиляє редагування. `onExit`
повертає фокус хосту, а `onHistory` делегує скасування/повторення його історії
транзакцій. `readOnly`, мітки та значення залишаються реактивними. Хост
відповідає за зберігання чернеток і розв'язання конфліктів.

Візуальним рушієм є [MathLive](https://mathlive.io/mathfield/guides/integration/),
що завантажується під час першого редагування. Шрифти зібрано в пакет
локально; компонент не завантажує ресурси з CDN, звукові файли або
обчислювальний рушій. Елементи керування MUI та кольори клавіатури успадковують
тему Prism. Санітизатор зберігає математичну верстку, редагований приймач
введення та локальні SVG-іконки, видаляючи активну розмітку та посилання на
зовнішні ресурси. Якщо візуальне завантаження не вдалося, поле вихідного коду
LaTeX залишається працездатним.

Неторкнутий блок зберігає свій точний вихідний текст, включно з закінченнями
рядків. Відредагований блок серіалізується як Markdown/LaTeX; сусідні
неторкнуті блоки залишаються побайтово ідентичними. Непідтримувані математичні
метадані залишаються в редакторі блоків зі збереженням вихідного коду. Порожній
візуальний слот зберігається явно як `\placeholder{}`. Синтаксичні помилки
залишаються видимими разом зі своїм вихідним кодом. Обмеження поля введення та
документа відхиляють зміну атомарно, а не зберігають обрізаний вираз.

Це редагування нотації. Воно не встановлює математичну еквівалентність, не
перевіряє доведення та не видає сертифікат; ці операції належать сервісу
верифікації хоста. Обмеження довжини не встановлюють часового ліміту для
довільного LaTeX або довірених макросів, визначених користувачем.

### Бейджі спостережень у графах знань {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` та `KnowledgeRelation` приймають необов'язковий `badges: readonly KnowledgeBadge[]`.
Кожен бейдж має `label` і необов'язковий MUI `tone` (`default`, `info`, `success`, `warning`, `error`).
Полотно й індекс рендерять однакові MUI-чипи з перенесенням рядків; текст бейджів бере участь у пошуку по індексу.
Оновлення спостережень зберігає ідентичність об'єкта, виділення та структуру інцидентності.

Бейджі є спостереженнями, які надає хост. Prism не робить висновків про коректність доведення або актуальність залежностей
на основі кольору, зв'язку чи успішного розміщення. Зберігайте незалежні виміри окремо, наприклад
`Judgment verified` і `Review dependencies`, та зберігайте точну ідентичність спостереження в інспекторі.

Використовуйте `useKnowledgeNavigation` із `@omnitron-dev/prism/components/knowledge-graph`
під час навігації вкладеними околицями (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), щоб фокус і межі
повторюваних портів залишалися передбачуваними під час переходів між графами.
Той самий підшлях експортує утиліти моделі графа `validateKnowledgeGraph`,
`projectKnowledgeGraph`, `incidenceGraph` та `defaultKnowledgeGraphLabels` для
валідації й проєктування обмежених подань поза межами React.

## Спільне редагування, чернетки та процеси рецензування {#collaborative-editing-and-reviews}

У парі з [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) пакет `@omnitron-dev/prism/components/research-editor` надає наскрізні примітиви для спільного редагування та рецензування публікацій:

- **Спільна робота в реальному часі та офлайн-чернетки:** `CollaborativeResearchEditor` обгортає `ResearchEditor` за допомогою `ResearchCollaboration` і `createNetronResearchTransport`, забезпечуючи потокову передачу змін діапазонів, виділення колег (`ResearchPeerSelection`), історію ревізій (`ResearchHistoryTransport`) та розв'язання конфліктів на рівні регіонів (`ResearchMergePlan`), водночас надійно зберігаючи офлайн-чернетки через `openResearchDraft` і `listResearchDrafts` (з викиданням `ResearchDraftConflictError` або `ResearchDraftRevokedError` у разі паралельних або відкликаних сесій).
- **Великі статті, діаграми, порівняння та візуальна математика:** `createResearchArticle` / `createResearchArticleAsync` індексують великі наукові рукописи у сторінки з прив'язкою до позицій у вихідному тексті (`ResearchArticle`, `ResearchComparison` — із підтримкою `initialChangeIndex`, керованих `changeIndex` / `onChangeIndexChange(index, change)` і `renderChangeActions(change, index)` — автономний `ResearchDiagram` з `embeddedMedia?: 'inline' | 'text'`, що дає змогу використовувати суворо текстові блок-схеми до завантаження Mermaid, зберігаючи інші рушії як блоки вихідного коду, `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; коли до `createResearchArticleAsync` передається `signal`, функція передає керування на мікрозадачу перед першим синхронним розбором, щоб застарілі правки в межах того самого циклу пропускали роботу, і негайно очищає свій таймер у разі переривання), тоді як `ResearchEditor` підтримує редагування між сторінками статті, реструктуризацію таблиць у TipTap та збереження чернеток рівнянь під час переіндексації.
- **Обговорення, пропозиції та робочі процеси (типи конфігурації й транспорту):** TypeScript-інтерфейси `ResearchDiscussions`, `ResearchSuggestions`, `ResearchWorkflow` і `ResearchNotifications` (експорти лише на рівні типів, що передаються як пропси до `CollaborativeResearchEditor`) підключають прив'язані до фрагментів тексту гілки обговорень, `@`-згадки, запропоновані зміни та багатоетапні стани затвердження до RPC-транспортів Titan-Lumen.
- **Маршрути рецензування, аналітика та вхідні:** `ResearchRouteBuilder` редагує умовні вкладені маршрути затвердження й етапи рецензування (`createResearchRoute`, `researchRouteError`); `ResearchReviewDashboard` і `ResearchReviewInsights` фільтрують актуальні вікна рецензування (обмежуючи паралельні завантаження сторінок щонайбільше до 2 за візит і об'єднуючи завершальні оновлення), здійснюють перехід від смуг трендів до відповідних документів та експортують авторизовані звіти у форматах CSV/JSON (`exportReviewOverview`, `researchReviewMetrics`); `ResearchNotificationCenter` і `ResearchInbox` відображають персональні елементи вхідних і синхронізують підтвердження прочитання через Netron.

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
