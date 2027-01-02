---
sidebar_position: 12
id: "uk/frontend/prism/research"
slug: "/uk/docs/frontend/prism/research"
title: "Дослідницькі робочі простори"
description: "Наукові документи, блокове редагування та типізовані графи знань зі спільною темою MUI."
locale: "uk"
canonicalId: "frontend/prism/research"
canonicalSha256: "c946942a2327718a"
---

# Дослідницькі робочі простори {#research-workspaces}

Prism надає незалежно компоновані компоненти для дослідницьких застосунків:

| Компонент | Імпорт | Відповідальність |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Відображають Markdown, рівняння, автономні діаграми Mermaid (суворий список дозволених текстових блок-схем `embeddedMedia="text"`), індексовані багатосторінкові статті, посторінкові порівняння (із керованою та некерованою навігацією змінами й `renderChangeActions`) і точні цитати з прив'язкою до джерела (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Редагування наукових блоків, таблиць і візуальних рівнянь LaTeX зі спільною роботою в реальному часі через Netron (`ResearchCollaboration`, `createNetronResearchTransport`), надійними офлайн-чернетками (`openResearchDraft`, `listResearchDrafts`), історією ревізій, прив'язаними обговореннями та пропозиціями |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter` | `@omnitron-dev/prism/components/research-editor` | Проєктування умовних багатоетапних маршрутів рецензування (`createResearchRoute`, `researchRouteError`), перегляд аналітики й трендів рецензування (`exportReviewOverview`, `researchReviewMetrics`), а також відображення особистих сповіщень вхідних повідомлень під керуванням контролера без інтерфейсу `ResearchInbox` (`new ResearchInbox(transport)`) |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Інспектування сутностей, типізованих зв'язків і вкладених околиць із навігацією зі збереженням фокуса й обмеженими портами |

Імпортуйте відповідний підшлях `styles.css` для кожного компонента. Відображайте їх
у межах теми Prism застосунку. Кнопки, поля пошуку, діалоги вставлення
та меню блоків використовують MUI, тому перевизначення компонентів і налаштування локалі
застосунку діють і всередині робочого простору.

`parseResearchMarkdown` розпізнає вбудовані та блокові рівняння без завантаження
рендерера рівнянь. Передавайте `sourceProfile="docusaurus"` у `ResearchDocument` або
`parseResearchMarkdown` під час відображення документів, що оголошують явні якорі
заголовків `{#id}`, посилання `#fragment` із простором імен і виноски у стилі Docusaurus
(`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вкладені виноски через
додаткові двокрапки на зовнішній парі, буквальні непарні відкривальні маркери з обмеженням глибини,
що застосовується перед вирівнюванням, незмінені огорожі всередині коду/математики/сирого HTML
та виноски одразу після завершеного HTML-коментаря або простого парного `<div>`; складні блоки HTML
потребують порожнього рядка; типовий профіль `'research'` трактує заголовки
буквально). Засіб читання та редактор виконують рендеринг через оголошену залежність KaTeX
у Prism; токенізатор Markdown постачається разом із Prism. Споживачам не потрібно
перевизначати другу версію рендерера. Діаграми центруються до своєї природної ширини
й стискаються до 75% на вузьких екранах перед горизонтальним прокручуванням; власні
рендерери можуть використовувати той самий розрахунок розмірів через `diagramMediaStyle(viewBox, fit)` і
`useDiagramFontRevision(fontFamily)` з `@omnitron-dev/prism/components/doc-layout`.

## Єдина візуальна система {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="uk" />

Кольори беруться з `theme.palette`; радіуси редактора та графа — з
`theme.shape.borderRadius`. Перевизначайте їх через
[тему Prism](./theme.md), замість додавати глобальний CSS для `button` або `input`.
Наукові компоненти також надають дві успадковані змінні CSS:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Перша керує структурними межами. Друга керує фокусом клавіатури
та індикатором вставлення в редакторі. Виділення змінює колір без зміщення
макета. Вузли, елементи керування, ребра React Flow та індекс із пошуком успадковують
ту саму палітру. Нативні елементи керування полотном залишаються обмеженими графом.

`className` і `sx` дозволяють композицію для кожного окремого екземпляра. Підписи графа й редактора можна
налаштовувати; передайте об'єкт `labels`, щоб локалізувати їхні елементи керування. Слот
`renderDetails` графа може містити специфічну для застосунку інформацію про ревізію та верифікацію
без прив'язування Prism до бекенда цього застосунку.

## Розділення семантики документа та знань {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="uk" />

`ResearchEditor` приймає `initialSource`. Його функція зворотного виклику `onChange` передає
`ResearchSnapshot`; викличте `getSource()`, щоб отримати точний поточний вихідний код.
Імперативний метод `ResearchEditorHandle.getSnapshot()` зчитує той самий стан,
включно з останньою доставленою транзакцією. Якщо фільтр ProseMirror відхиляє
транзакцію редагування документа, вихідного коду блока або посилання, редактор генерує
подію `source_rejected` і залишає діалог редагування відкритим із незміненим введенням
користувача. Замінюйте React-ключ під час завантаження
іншої редакції або явно узгоджуйте наявну чернетку перед її
заміною. `readOnly` вимикає редагування безпосередньо на самій поверхні contenteditable.

Зареєстровані наукові віджети використовують явні записи типу й версії. Документ
не може авторизувати нові виконувані віджети. Непідтримувані вихідні блоки залишаються
збереженими, а зміна реєстру віджетів хоста не призводить до втрати чернетки.

`KnowledgeGraph` приймає `KnowledgeGraphData` зі стабільними ідентифікаторами сутностей і зв'язків.
Зв'язки мають упорядковані порти входу та виходу: вони не вирівнюються
в довільні попарні ребра. Компонент валідує посилання перед
проєкцією та обмежує відображувану околицю параметром `visibleBudget`.
Пропущені зв'язки підраховуються явно. Перетягування змінює візуальні координати
через `onLayoutChange`; воно не змінює сам зв'язок знань.

Ролі ребер вимірюються й розміщуються разом, із прямокутниками підписів, що не перетинаються
та також оминають межі вузлів. Пунктирні лінії-виноски зберігають зв'язок зі зміщеними
підписами; повторювані ролі ніколи не об'єднуються. `edgeLabelGap` і `edgeLabelMaxWidth`
налаштовують відступи й перенесення рядків. Масштабування за розміром області перегляду враховує межі підписів. Клацання
по лінії вибирає зв'язок; перетягування й надалі змінює лише координати.
Розгортання графа відкриває повноекранний діалог, доступна назва якого береться з
видимого заголовка графа (`labels.title`), а натискання Escape або кнопки згортання
повертає фокус клавіатури на вбудовану кнопку розгортання (`labels.expand` /
`labels.collapse`).

Хост відповідає за збереження даних, дозволи, вибір ревізії та перевірку доведень.
Візуальне виділення чи відрендерене рівняння не є сертифікатом доведення. Передавайте
статус верифікації та діагностику з боку хоста через `renderDetails` і
звичайні компоненти Prism.

## Рівняння на місці {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="uk" />

Вбудовані та виключні рівняння відкриваються безпосередньо в документі. Клацніть рівняння або
перейдіть до сусіднього вбудованого рівняння клавішею зі стрілкою. Комбінація `Ctrl/Command + Shift + M`
вставляє вбудоване рівняння. `Escape` або `Enter` повертають до документа;
`Shift + Enter` залишається доступною для MathLive. Граничні стрілки виводять курсор за межі
формули. Виключне рівняння без досяжного текстового сусіда створює один
редагований абзац під час виходу. Зміни у формулах беруть участь в історії
скасування та повтору документа, включно з редагуваннями в полі вихідного коду LaTeX.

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
MathLive. MathLive використовує спільну для всього документа локаль і віртуальну клавіатуру. Редактори на
одній сторінці повинні спільно використовувати локаль застосунку. Хост може налаштовувати макроси,
вбудовані скорочення та прив'язки клавіш через `math.options`. Це початкові
довірені параметри: перемонтуйте поле введення, щоб замінити їх. Імпортований текст документа
ніколи не надає виконувану конфігурацію.

`MathInput` також можна використовувати незалежно. Передавайте контрольовані `value` та
`onChange`; повернення `false` синхронно відхиляє редагування. `onExit` передає
фокус назад хосту, а `onHistory` делегує скасування та повтор його історії
транзакцій. `readOnly`, підписи та значення залишаються реактивними. Хост відповідає за збереження
чернеток і вирішення конфліктів.

Візуальним рушієм є [MathLive](https://mathlive.io/mathfield/guides/integration/),
який завантажується під час першого редагування. Шрифти постачаються локально; компонент не завантажує
ресурси з CDN, звукові файли чи обчислювальний рушій. Елементи керування MUI та кольори клавіатури
успадковують тему Prism. Санітайзер зберігає математичну розмітку, редаговане
поле перехоплення введення та локальні іконки SVG, водночас видаляючи активну розмітку й посилання на зовнішні
ресурси. Якщо візуальне завантаження не вдається, поле вихідного коду LaTeX залишається придатним для роботи.

Незачеплений блок зберігає свій точний вихідний код, включно з кінцями рядків. Відредагований
блок серіалізується як Markdown/LaTeX; сусідні незачеплені блоки залишаються
побайтово ідентичними. Непідтримувані математичні метадані залишаються в блоковому редакторі, що
зберігає вихідний код. Порожній візуальний слот явно зберігається як `\placeholder{}`. Синтаксичні
помилки залишаються видимими разом із їхнім вихідним кодом. Обмеження введення й документа відхиляють
зміну атомарно замість збереження обрізаного виразу.

Це редагування нотації. Воно не встановлює математичну еквівалентність,
не перевіряє доведення та не видає сертифікат; ці операції належать сервісу
верифікації хоста. Обмеження довжини не встановлюють часових меж для довільного
LaTeX або довірених макросів, визначених користувачем.

### Бейджі спостережень у графах знань {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` та `KnowledgeRelation` приймають необов'язкове поле `badges: readonly KnowledgeBadge[]`.
Кожен бейдж має `label` і необов'язковий `tone` MUI (`default`, `info`, `success`, `warning`, `error`).
Полотно та індекс відображають однакові чипи MUI з перенесенням рядків; текст бейджа бере участь у пошуку по індексу.
Оновлення спостережень зберігає ідентичність об'єктів, виділення та структуру інцидентності.

Бейджі — це спостереження, надані хостом. Prism не робить висновків про коректність доведення чи актуальність залежностей
на основі кольору, зв'язку або успішної побудови макета. Розділяйте незалежні виміри, наприклад
`Judgment verified` і `Review dependencies`, і зберігайте точну ідентичність спостереження в інспекторі.

Використовуйте `useKnowledgeNavigation` з `@omnitron-dev/prism/components/knowledge-graph`
під час навігації вкладеними околицями (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), щоб фокус і межі повторюваних
портів залишалися передбачуваними між переходами графа. Той самий підшлях експортує
утиліти моделі графа `validateKnowledgeGraph`, `projectKnowledgeGraph`,
`incidenceGraph` і `defaultKnowledgeGraphLabels` для валідації та проєктування
обмежених представлень поза React.

## Спільне редагування, чернетки та процеси рецензування {#collaborative-editing-and-reviews}

У поєднанні з [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx)
пакет `@omnitron-dev/prism/components/research-editor` надає наскрізні примітиви
для спільного редагування та рецензування публікацій:

- **Спільна робота в реальному часі та офлайн-чернетки:** `CollaborativeResearchEditor` обгортає
  `ResearchEditor` за допомогою `ResearchCollaboration` та
  `createNetronResearchTransport`, забезпечуючи потокову передачу змін діапазонів, виділень інших учасників
  (`ResearchPeerSelection`), історії ревізій (`ResearchHistoryTransport`) та
  розв'язання конфліктів на рівні регіонів (`ResearchMergePlan`), а також надійно зберігаючи
  офлайн-чернетки через `openResearchDraft` і `listResearchDrafts`
  (викликаючи `ResearchDraftConflictError` або `ResearchDraftRevokedError` у разі
  паралельних або відкликаних сесій).
- **Великі статті, діаграми, порівняння та візуальна математика:** `createResearchArticle` /
  `createResearchArticleAsync` індексують великі наукові рукописи у
  сторінки з прив'язкою до позицій у вихідному тексті (`ResearchArticle`, `ResearchComparison` — з підтримкою
  `initialChangeIndex`, керованих `changeIndex` / `onChangeIndexChange(index, change)`
  та `renderChangeActions(change, index)` — автономний `ResearchDiagram` із
  `embeddedMedia?: 'inline' | 'text'`, що дозволяє використовувати суто текстові блок-схеми до
  завантаження Mermaid, залишаючи при цьому рушії, відмінні від Mermaid, у вигляді вихідних блоків,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; коли до
  `createResearchArticleAsync` передається `signal`, функція віддає керування на одну мікрозадачу
  перед першим синхронним розбором, щоб витіснені редагування в межах того самого кроку пропускали роботу, і
  негайно скидає свій таймер при перериванні), тоді як `ResearchEditor` підтримує редагування
  між сторінками статті, реструктуризацію таблиць у TipTap та збереження чернеток рівнянь
  під час переіндексації.
- **Обговорення, пропозиції та робочі процеси (типи конфігурації/транспорту):**
  інтерфейси TypeScript `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow` і `ResearchNotifications` (експорти лише на рівні типів, що передаються як
  пропси до `CollaborativeResearchEditor`) підключають прив'язані до фрагментів тексту ланцюжки обговорень,
  `@`-згадки, запропоновані зміни та багатоетапні стани затвердження до RPC-транспортів
  Titan-Lumen.
- **Маршрути рецензування, аналітика та вхідні сповіщення:** `ResearchRouteBuilder` редагує умовні
  вкладені маршрути затвердження та етапи рецензування (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` та `ResearchReviewInsights`
  фільтрують актуальні вікна рецензування (обмежуючи кількість одночасних завантажень сторінок щонайбільше двома за
  візит і об'єднуючи наступні оновлення), переходять зі стовпців трендів до відповідних
  документів та експортують авторизовані звіти CSV/JSON (`exportReviewOverview`,
  `researchReviewMetrics`); `<ResearchNotificationCenter inbox={...} />` відображає
  елементи особистої скриньки вхідних повідомлень, керованої класом контролера без UI `ResearchInbox`
  (`new ResearchInbox(transport)`), який синхронізує сповіщення про прочитання через Netron.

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
