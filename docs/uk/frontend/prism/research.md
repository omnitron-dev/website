---
sidebar_position: 12
id: "uk/frontend/prism/research"
slug: "/uk/docs/frontend/prism/research"
title: "Дослідницькі робочі простори"
description: "Наукові документи, блокове редагування та типізовані графи знань зі спільною темою MUI."
locale: "uk"
canonicalId: "frontend/prism/research"
canonicalSha256: "c8ee27a7ccd5e363"
---

# Дослідницькі робочі простори {#research-workspaces}

Prism надає незалежно комбіновані компоненти для дослідницьких застосунків:

| Компонент | Імпорт | Призначення |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Рендеринг Markdown, формул, діаграм, індексованих багатосторінкових статей, посторінкових порівнянь і точних цитат із прив'язкою до джерела (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Редагування наукових блоків, таблиць і візуальних LaTeX-рівнянь зі спільною роботою в реальному часі через Netron (`ResearchCollaboration`, `createNetronResearchTransport`), надійними офлайн-чернетками (`openResearchDraft`, `listResearchDrafts`), історією версій, прив'язаними обговореннями та пропозиціями |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Проєктування умовних багатоетапних маршрутів рецензування (`createResearchRoute`, `researchRouteError`), перегляд аналітики й трендів рецензування (`exportReviewOverview`, `researchReviewMetrics`), а також керування особистими сповіщеннями у вхідних |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Дослідження сутностей, типізованих зв'язків і вкладених околів із навігацією зі збереженням фокусу та обмеженими портами |

Імпортуйте відповідний підшлях `styles.css` для кожного компонента. Рендерте їх
у межах теми Prism вашого застосунка. Кнопки, поля пошуку, діалоги вставлення
та меню блоків використовують MUI, тому перевизначення компонентів і налаштування
локалі застосунка діють також і всередині робочого простору.

`parseResearchMarkdown` розпізнає вбудовані та блокові рівняння без завантаження
рендерера формул. Передавайте `sourceProfile="docusaurus"` у `ResearchDocument` або
`parseResearchMarkdown` під час рендерингу документів, які оголошують явні якорі
заголовків `{#id}` та посилання з простором імен `#fragment` (типовий профіль `'research'`
трактує заголовки буквально). Засіб перегляду та редактор виконують рендеринг через
оголошену в Prism залежність KaTeX; токенізатор Markdown постачається разом із Prism.
Споживачам не потрібно перевизначати другу версію рендерера. Діаграми центруються до
своєї природної ширини та стискаються до 75% на вузьких екранах перед горизонтальним
прокручуванням; власні рендерери можуть використовувати те саме масштабування через
`diagramMediaStyle(viewBox, fit)` та `useDiagramFontRevision(fontFamily)` з
`@omnitron-dev/prism/components/doc-layout`.

## Єдина візуальна система {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="uk" />

Кольори беруться з `theme.palette`, а радіуси заокруглення редактора та графа — з
`theme.shape.borderRadius`. Перевизначайте їх через
[тему Prism](./theme.md), а не додаючи глобальний CSS для `button` чи `input`.
Наукові компоненти також надають дві успадковувані CSS-змінні:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Перша керує структурними межами. Друга відповідає за фокус клавіатури
та індикатор вставлення в редакторі. Виділення змінює колір без зсуву
макета. Вузли, елементи керування, ребра React Flow та індекс із пошуком
успадковують ту саму палітру. Нативні елементи керування полотном залишаються
обмеженими самим графом.

`className` і `sx` дають змогу налаштовувати композицію для кожного екземпляра.
Підписи графа та редактора є конфігурованими; передайте об'єкт `labels`, щоб
локалізувати їхні елементи керування. Слот `renderDetails` графа може містити
специфічну для застосунка інформацію про ревізію та верифікацію без прив'язки
Prism до бекенда цього застосунка.

## Відокремлюйте семантику документа та знань {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="uk" />

`ResearchEditor` приймає `initialSource`. Його зворотний виклик `onChange` передає
`ResearchSnapshot`; викличте `getSource()`, щоб отримати точний поточний вихідний код.
Імперативний метод `ResearchEditorHandle.getSnapshot()` зчитує той самий стан,
включно з останньою переданою транзакцією. Замінюйте ключ React під час
завантаження іншої редакції або явно узгоджуйте наявну чернетку перед її
заміною. `readOnly` вимикає редагування безпосередньо на самій поверхні contenteditable.

Зареєстровані наукові віджети використовують явні записи типу та версії. Документ
не може авторизувати нові виконувані віджети. Непідтримувані вихідні блоки
залишаються збереженими, а зміна реєстру віджетів хоста не призводить до втрати чернетки.

`KnowledgeGraph` приймає `KnowledgeGraphData` зі стабільними ідентифікаторами сутностей
і зв'язків. Зв'язки мають упорядковані порти входу та виходу: вони не сплющуються
у довільні попарні ребра. Компонент валідує посилання перед проєкцією та обмежує
відображуваний окіл за допомогою `visibleBudget`. Пропущені зв'язки підраховуються
явно. Перетягування змінює візуальні координати через `onLayoutChange`; воно не
змінює сам зв'язок знань.

Ролі ребер вимірюються та розміщуються разом, із неперекривними рамками підписів,
які також уникають меж вузлів. Пунктирні виносні лінії зберігають зв'язок зі зміщеними
підписами; повторювані ролі ніколи не об'єднуються. `edgeLabelGap` і `edgeLabelMaxWidth`
налаштовують відступи та перенесення. Масштабування до розмірів екрана враховує
область підписів. Клацання по лінії вибирає зв'язок; перетягування й надалі змінює
лише координати. Розгортання графа відкриває повноекранний діалог, доступне ім'я
якого береться з видимого заголовка графа (`labels.title`), а натискання Escape або
Collapse повертає фокус клавіатури на вбудовану кнопку Expand (`labels.expand` /
`labels.collapse`).

Хост відповідає за збереження даних, дозволи, вибір ревізії та перевірку доведень.
Візуальне виділення або відрендерене рівняння не є сертифікатом доведення. Надавайте
статус верифікації та діагностику з боку хоста через `renderDetails` і звичайні
компоненти Prism.

## Рівняння безпосередньо в тексті {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="uk" />

Вбудовані та блокові рівняння відкриваються безпосередньо всередині документа. Клацніть
рівняння або перейдіть у сусіднє вбудоване рівняння клавішею зі стрілкою. `Ctrl/Command + Shift + M`
вставляє вбудоване рівняння. `Escape` або `Enter` повертає до документа;
`Shift + Enter` залишається доступним для MathLive. Граничні стрілки виводять курсор
за межі формули. Блокове рівняння без досяжного текстового сусіда створює під час
виходу один редагований абзац. Редагування формул беруть участь в історії
скасування та повтору документа, включно зі змінами з поля вихідного коду LaTeX.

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
застосунка. Хост може налаштовувати макроси, вбудовані скорочення та прив'язки
клавіш через `math.options`. Це початкові довірені налаштування: щоб їх замінити,
перемонтуйте поле введення. Імпортований текст документа ніколи не надає виконуваної конфігурації.

`MathInput` також можна використовувати незалежно. Передайте контрольовані `value` та
`onChange`; повернення `false` синхронно відхиляє редагування. `onExit` повертає
фокус хосту, а `onHistory` делегує скасування/повтор до його історії транзакцій.
`readOnly`, підписи та значення залишаються реактивними. Хост відповідає за зберігання
чернеток і розв'язання конфліктів.

Візуальним рушієм є [MathLive](https://mathlive.io/mathfield/guides/integration/),
який завантажується під час першого редагування. Шрифти зібрані локально; компонент
не завантажує ресурси з CDN, аудіофайли чи обчислювальний рушій. Елементи керування MUI
та кольори клавіатури успадковують тему Prism. Санітайзер зберігає математичну розмітку,
редагований приймач введення та локальні SVG-іконки, водночас видаляючи активну розмітку
й посилання на зовнішні ресурси. Якщо візуальне завантаження не вдасться, поле вихідного
коду LaTeX залишається працездатним.

Неторкнутий блок зберігає свій точний вихідний код, включно з закінченнями рядків.
Відредагований блок серіалізується як Markdown/LaTeX; сусідні неторкнуті блоки
залишаються побайтово ідентичними. Непідтримувані математичні метадані залишаються
в редакторі блоків, що зберігає вихідний код. Порожній візуальний слот явно зберігається
як `\placeholder{}`. Синтаксичні помилки залишаються видимими разом із їхнім вихідним
кодом. Обмеження поля введення та документа відхиляють зміну атомарно, а не зберігають
обрізаний вираз.

Це редагування нотації. Воно не встановлює математичну еквівалентність,
не валідує доведення та не видає сертифікат; ці операції належать сервісу верифікації
хоста. Обмеження довжини не встановлюють часових меж для довільного LaTeX або
довірених макросів, визначених користувачем.

### Бейджі спостережень у графах знань {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` і `KnowledgeRelation` приймають необов'язкову властивість `badges: readonly KnowledgeBadge[]`.
Кожен бейдж має `label` та необов'язковий `tone` з MUI (`default`, `info`, `success`, `warning`, `error`).
Полотно та індекс рендерять однакові чипи MUI з перенесенням; текст бейджів бере участь у пошуку по індексу.
Оновлення спостережень зберігає ідентичність об'єктів, виділення та структуру інцидентності.

Бейджі є спостереженнями, які надає хост. Prism не робить висновків про валідність доведення
чи актуальність залежностей на основі кольору, зв'язку або успішного компонування. Тримайте
незалежні виміри окремо, наприклад `Judgment verified` і `Review dependencies`, і зберігайте
точну ідентичність спостереження в інспекторі.

Використовуйте `useKnowledgeNavigation` з `@omnitron-dev/prism/components/knowledge-graph`
під час навігації вкладеними околами (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), щоб фокус і межі повторюваних
портів залишалися передбачуваними під час переходів між графами. Той самий підшлях
експортує утиліти моделі графа `validateKnowledgeGraph`, `projectKnowledgeGraph`,
`incidenceGraph` та `defaultKnowledgeGraphLabels` для валідації й проєктування обмежених
подань поза межами React.

## Спільне редагування, чернетки та процеси рецензування {#collaborative-editing-and-reviews}

У поєднанні з [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx)
пакет `@omnitron-dev/prism/components/research-editor` надає наскрізні примітиви
для спільного редагування та рецензування публікацій:

- **Спільна робота в реальному часі та офлайн-чернетки:** `CollaborativeResearchEditor` обгортає
  `ResearchEditor` за допомогою `ResearchCollaboration` та
  `createNetronResearchTransport`, передаючи діапазонні редагування, виділення учасників
  (`ResearchPeerSelection`), історію версій (`ResearchHistoryTransport`) і
  розв'язання конфліктів на рівні регіонів (`ResearchMergePlan`), водночас зберігаючи
  надійні офлайн-чернетки через `openResearchDraft` і `listResearchDrafts`
  (викидаючи `ResearchDraftConflictError` або `ResearchDraftRevokedError` при
  конкурентних або відкликаних сесіях).
- **Великі статті, таблиці та візуальна математика:** `createResearchArticle` /
  `createResearchArticleAsync` індексують великі наукові рукописи у сторінки з
  прив'язкою до позицій у джерелі (`ResearchArticle`, `ResearchComparison`,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`),
  тоді як `ResearchEditor` підтримує редагування між сторінками статті, реструктуризацію
  таблиць у TipTap і збереження чернеток рівнянь під час переіндексації.
- **Обговорення, пропозиції та процеси:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` та `ResearchNotifications` підключають
  прив'язані до фрагментів гілки обговорень, `@`-згадки, запропоновані зміни та багатоетапні
  стани затвердження до RPC-транспортів Titan-Lumen.
- **Маршрути рецензування, аналітика та вхідні:** `ResearchRouteBuilder` редагує умовні
  вкладені маршрути затвердження та етапи рецензентів (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` і `ResearchReviewInsights`
  фільтрують актуальні вікна рецензування, переходять зі стовпчиків трендів до відповідних
  документів і експортують авторизовані звіти CSV/JSON (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` і `ResearchInbox`
  відображають особисті елементи вхідних та синхронізують підтвердження прочитання через Netron.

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
