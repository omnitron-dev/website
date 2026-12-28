---
sidebar_position: 4
id: "uk/frontend/prism/layouts"
slug: "/uk/docs/frontend/prism/layouts"
title: "Макети"
description: "DashboardLayout + три макети автентифікації + базові примітиви макетів."
locale: "uk"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "7caf170d516dcb5d"
---

# Макети {#layouts}

Макети — це компоненти-оболонки сторінок: вони керують каркасом інтерфейсу (бічною панеллю, заголовком, нижнім колонтитулом) і вбудовують вміст вашого маршруту (зазвичай `<Outlet />` з react-router).

Усе розміщено в **єдиному** підшляху `@omnitron-dev/prism/layouts`. Глибоких імпортів на кшталт `/layouts/dashboard`, `/layouts/auth` або `/layouts/core` **немає** — мапа `exports` пакета оголошує лише `./layouts`, тому глибокі імпорти не розв’язуватимуться.

```tsx
import {
  // Application shell
  DashboardLayout,
  // Auth shells
  AuthCenteredLayout,
  AuthSplitLayout,
  AuthSimpleLayout,
  // Context / config
  LayoutProvider,
  useLayoutContext,
  useLayoutConfig,
  useNavActive,
  // Core primitives (build-your-own)
  LayoutSection,
  MainSection,
  HeaderSection,
  UserMenu,
} from '@omnitron-dev/prism/layouts';
```

| Експорт | Призначення |
| ------ | ---------- |
| `DashboardLayout` | Повна оболонка застосунку — бічна / верхня / комбінована навігація + заголовок + вміст |
| `DashboardContent` | Обгортка вмісту з внутрішніми відступами для використання всередині `<main>` панелі керування |
| `PanelLayout` / `SidebarToggle` | Вкладена навігація з незалежним станом згортання та спільним крайовим елементом керування |
| `Sidenav` / `MobileSidenav` | Настільна / мобільна бічна панель (відображається компонентом `DashboardLayout`) |
| `AuthCenteredLayout` | Оболонка автентифікації з центрованою карткою (вхід / реєстрація / скидання пароля) |
| `AuthSplitLayout` | Оболонка автентифікації з розділеним екраном (ілюстрація + форма) |
| `AuthSimpleLayout` | Мінімалістична оболонка для автентифікації, сторінок помилок або технічного обслуговування |
| `LayoutProvider` | Провайдер контексту, що зберігає конфігурацію макета та стан навігації |
| `LayoutSection` / `MainSection` | Структурні примітиви для власних оболонок |
| `HeaderSection` / `HeaderToolbar` | Фіксований заголовок на основі слотів |
| `UserMenu` | Випадне меню облікового запису з кнопкою-аватаром для слота `rightArea` заголовка |

Єдиного компонента `<AuthLayout>` **не існує** (є лише _типи_ `AuthLayoutProps` / `AuthLayoutVariant`), так само як **немає** й `<CoreLayout>` — мінімальну оболонку складають із `LayoutSection` + `HeaderSection` або використовують `AuthSimpleLayout`.

## Вторинна навігація з `<PanelLayout>` {#secondary-navigation-with-panellayout}

Використовуйте один `DashboardLayout` для всього застосунку та розміщуйте всередині нього `PanelLayout` для змісту корпусу, навігації по документах, індексів графів або інструментів адміністрування. Кожна панель може згортатися незалежно. Основний редактор залишається змонтованим, коли панель згортається або відкривається її мобільна висувна панель. Передайте панель як функцію, щоб забезпечити компактну навігацію зі збереженням того самого компонента та його стану. Звичайний вузол React залишається змонтованим, але прихованим у згорнутому стані. Мобільні висувні панелі зберігають свій вміст між відкриттями.

```tsx
import { PanelLayout } from '@omnitron-dev/prism/layouts';

<PanelLayout
  title="Document contents"
  labels={{ expand: 'Expand contents', collapse: 'Collapse contents', close: 'Close contents' }}
  persistKey="research.document-contents"
  navigationKey={selectedDocumentId}
  panel={({ collapsed }) => <DocumentContents compact={collapsed} />}
>
  <DocumentEditor />
</PanelLayout>
```

`PanelLayout` не потребує маршрутизатора. `navigationKey` закриває мобільну висувну панель після того, як хост змінює вибір; застосунки з маршрутизацією можуть передавати `useLocation().key`. Це не скидає налаштування для настільного режиму. Використовуйте окремі значення `persistKey` для бічної панелі застосунку та кожного типу вкладеної панелі. Типова контрольна точка для настільного режиму — `md`, ширина у розгорнутому стані — 264 px, а зміщення фіксації — 88 px. Компактна рейка має ширину 64 px. Її висота однакова в обох режимах: типово `calc(100dvh - (offset + 24px))`. За потреби перевизначайте `height` для вбудованих поверхонь, таких як граф, а також `collapsedWidth`, `layoutQuery`, `width`, `offset` і `sx`. `DocSidebar` підтримує `compact`, повні підказки й мітки доступності, ідентифікацію активного пункту призначення та необов’язкові значення `shortLabel` для елементів. Приховуйте допоміжні елементи керування пошуком замість їх розмонтування, якщо важливо зберегти стан введеного тексту. Панель керування та вкладені панелі спільно використовують `SidebarToggle` і тематизований `Scrollbar`; стилізація смуги прокручування також застосовується до вкладених областей переповнення через базові CSS-стилі Prism. На точних вказівниках повзунки з’являються при наведенні курсора або фокусі клавіатури всередині області без зміни макета. Сенсорне введення залишає нативні елементи керування видимими; режим примусових кольорів зберігає нативні кольори та розміри.

Компонент використовує нативні елементи керування MUI та спільне сховище налаштувань Prism, включно з його резервним механізмом на випадок збою сховища. Тіло панелі може перемонтажуватися під час перетину мобільної контрольної точки; виносьте довготривалі чернетки та стан пошуку у відповідний модуль-власник.

`DashboardLayout.labels` локалізує відкриття/закриття навігації, згортання/розгортання, основний орієнтир і посилання переходу до вмісту. `slotProps.main.id` та `className` інтегруються з керуванням фокусом і фрагментною навігацією застосунку. Його мобільна висувна панель закривається при фактичному переході маршрутизатора; згорнуті пункти призначення зберігають доступні назви та значення `aria-current`. Публічний вебсайт і робочий простір мають відображати окремі оболонки, а не поміщати весь застосунок усередину обмеженого маркетингового контейнера.

## `<DashboardLayout>` {#dashboardlayout}

Оболонка консолі адміністратора / оператора. Вона обгортає дочірні елементи в [`LayoutProvider`](#layoutprovider) та відображає заголовок і бічну навігацію, верхню навігацію або обидві — залежно від `initialConfig.navigationMenuType` (типово `'sidenav'`).

```tsx
import { DashboardLayout, UserMenu } from '@omnitron-dev/prism/layouts';
import type { LayoutNavData } from '@omnitron-dev/prism/layouts';
import { Outlet } from 'react-router-dom';

const navData: LayoutNavData = [
  {
    id: 'main',
    subheader: 'Overview',
    items: [
      { id: 'dashboard', title: 'Dashboard', path: '/', icon: <DashboardIcon /> },
      { id: 'apps', title: 'Apps', path: '/apps', icon: <AppsIcon /> },
    ],
  },
  {
    id: 'infra',
    subheader: 'Infrastructure',
    items: [
      {
        id: 'infrastructure',
        title: 'Infrastructure',
        icon: <GridIcon />,
        children: [
          { id: 'containers', title: 'Containers', path: '/containers' },
          { id: 'nodes', title: 'Nodes', path: '/nodes' },
        ],
      },
      {
        id: 'settings',
        title: 'Settings',
        path: '/settings',
        icon: <CogIcon />,
        allowedRoles: ['admin'],
      },
    ],
  },
];

function ConsoleShell() {
  return (
    <DashboardLayout
      logo={<Logo size={32} />}
      navData={navData}
      headerSlots={{
        centerArea: <CommandPaletteTrigger />,
        rightArea: (
          <>
            <NotificationsBell />
            <UserMenu user={{ name: 'Ada Lovelace', email: 'ada@example.com' }} />
          </>
        ),
      }}
      initialConfig={{ navigationMenuType: 'sidenav', sidenavVariant: 'default' }}
      persistKey="console"
    >
      <Outlet />
    </DashboardLayout>
  );
}
```

### Обмежені робочі простори {#bounded-workspaces}

Для терміналів, редакторів та інфраструктурних консолей установіть `contentMode="workspace"`. Оболонка використовує `100dvh`, утримує заголовок і нижній колонтитул у межах доступної висоти та надає основній області `minHeight: 0` і приховане переповнення. Дочірні елементи мають використовувати flex-розміщення з `minHeight: 0` і `minWidth: 0`; розміщуйте прокручування на тій панелі, яка за нього відповідає. Щоб прокручувати звичайні сторінки всередині тієї самої оболонки, використовуйте `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Типовий режим `document` зберігає звичайне прокручування сторінки для інших застосунків.

### Властивості {#props}

| Властивість | Тип | Типово | Примітки |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Вміст сторінки (ваш `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Потік документа або оболонка, обмежена областю перегляду, панелі якої самі керують прокручуванням |
| `navData` | `LayoutNavData` | — | Дерево навігації — `LayoutNavSection[]` (див. нижче) |
| `headerSlots` | `HeaderSlots` | — | Вміст заголовка за слотами (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Логотип, що відображається в бічній панелі (і в лівому слоті мобільного заголовка) |
| `compactLogo` | `ReactNode` | — | Компактний логотип, що відображається у згорнутих / міні-рейках навігації |
| `labels` | `Partial<DashboardLabels>` | — | Локалізовані мітки доступності для елементів керування навігацією оболонки |
| `footer` | `ReactNode` | — | Відображається внизу основної колонки |
| `sidenavFooter` | `ReactNode` | — | Вміст нижньої частини, закріплений усередині бічної панелі |
| `layoutQuery` | `Breakpoint` | `'lg'` | Контрольна точка, на якій і вище якої показується настільна бічна панель і приховується мобільна висувна панель та кнопка меню |
| `initialConfig` | `Partial<LayoutConfig>` | — | Початкова конфігурація макета (тип навігації, варіант бічної панелі, колір навігації, …) |
| `persistKey` | `string` | — | Якщо задано, стан згортання бічної панелі зберігається в `localStorage` під цим ключем. Використовуйте унікальний ключ для кожного макета (наприклад, `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` передається до `HeaderSection`; `main` приймає `{ id, className, sx, disablePadding, maxWidth }` |

Властивостей `brand`, `navItems`, `topRight`, `topLeft`, `sidebarWidth`, `defaultCollapsed`, `persistCollapse`, `showBreadcrumbs` або `userRoles` **немає**. Заголовок формується через `headerSlots`; логотип передається через `logo`; навігація використовує `navData`; а видимість пунктів навігації задається для кожного елемента окремо за допомогою `allowedRoles` / `allowedPermissions` (див. [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Кнопка мобільного меню додається автоматично"}
Коли бічна панель активна, `DashboardLayout` додає кнопку-гамбургер `<IconButton>` до `leftArea` заголовка нижче контрольної точки `layoutQuery` (вона перемикає мобільну висувну панель). Вам не потрібно додавати її самостійно — усе, що ви передаєте в `headerSlots.leftArea`, відображається **після** неї.
:::

### `LayoutNavData` {#layoutnavdata}

Навігація — це список **розділів**, кожен із яких має необов’язковий підзаголовок і список пунктів:

```typescript
type LayoutNavData = LayoutNavSection[];

interface LayoutNavSection {
  id: string;
  subheader?: string;       // group heading
  items: LayoutNavItem[];
}
```

### `LayoutNavItem` {#layoutnavitem}

```typescript
interface LayoutNavItem {
  id: string;                       // unique item ID (required)
  title: string;                    // display label
  path?: string;                    // route (leaf items)
  icon?: ReactNode;                 // icon element
  info?: ReactNode;                 // trailing info/label
  caption?: string;                 // secondary description text
  disabled?: boolean;
  external?: boolean;               // external link
  children?: LayoutNavItem[];       // nested menu — expands inline
  allowedRoles?: string[];          // visibility filter (roles)
  allowedPermissions?: string[];    // visibility filter (permissions)
  deepMatch?: boolean;              // active on child routes (default: true)
  badge?: string | number;          // count / "new" indicator
  selectionPrefix?: string | string[]; // keep active across disjoint URL spaces
}
```

Бічна панель і верхня навігація підсвічують розділ для поточного шляху. Починаючи з Prism 0.4.15, внутрішнє посилання може містити фільтр або фрагмент і все одно позначати свій розділ як активний. Наприклад, посилання на `/projects/reports/apps?stack=dev` залишається підсвіченим на `/projects/reports/apps/dev/api`.

- **Точний збіг** порівнює сегменти шляху після видалення параметрів запиту, фрагмента та кінцевої скісної риски.
- **`deepMatch`** типово також зіставляє дочірні шляхи. Використовуйте `deepMatch: false` для оглядової сторінки робочого простору, щоб під час відкриття дочірнього розділу підсвічування переміщалося туди.
- **`selectionPrefix`** додає буквальний префікс для альтернативної URL-адреси. Запис за адресою `/communities` може використовувати `selectionPrefix: '/c/'`, щоб залишатися активним на `/c/opensource`. Кінцева скісна риска відрізняє цей префікс від `/calendar`.

Пункти з `children` відображаються як розгортувані вбудовані групи; батьківський пункт залишається підсвіченим, коли активний один із його нащадків.

### Поведінка {#behaviour}

- **Тип навігації** — `initialConfig.navigationMenuType` обирає `'sidenav'` (типово), `'topnav'` або `'combo'` (обидва). Режими sidenav та combo відображають `Sidenav` + `MobileSidenav`; topnav та combo відображають панель `Topnav`.
- **Варіанти бічної панелі** — `initialConfig.sidenavVariant` набуває значень `'default'`, `'mini'` або `'stacked'`; ширина береться з `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Адаптивність** — на контрольній точці `layoutQuery` і вище відображається настільна `Sidenav`, а основний вміст зміщується на ширину висувної панелі; нижче цієї точки бічна панель перетворюється на висувну панель `MobileSidenav`, яка перемикається доданою кнопкою меню в заголовку. `MobileSidenav` визначає контрольні точки через `useTheme()` (працює як із власною темою, так і з типовою темою MUI) і миттєво закриває будь-яку відкриту панель (`transitionDuration: 0`, звільняючи модальну пастку фокуса та блокування прокручування `body`), коли область перегляду розширюється до `layoutQuery` або змінюється маршрут.
- **Збереження стану згортання** — перемикання згортання зберігається у сховищі налаштувань під ключем `persistKey` (і відновлюється під час монтування). Без `persistKey` стан згортання зберігається лише в пам’яті.
- **Доступність** — відображає `SkipLink` до `#main-content`, орієнтир `role="main"` та ARIA-мітки для заголовка й навігації.

### `DashboardContent` {#dashboardcontent}

Необов’язкова обгортка з внутрішніми відступами для вмісту, що відображається всередині `<main>` панелі керування (зручно, коли ви не передаєте `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Властивість | Тип | Типово |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Щільність макета {#layout-density}

Щільність — це параметр у сховищі налаштувань Prism, а не властивість макета; зчитуйте та записуйте її через `useSettingsStore`:

```tsx
import { useSettingsStore } from '@omnitron-dev/prism';

function DensityToggle() {
  const density = useSettingsStore((s) => s.density);
  const setDensity = useSettingsStore((s) => s.setDensity);
  return (
    <select value={density} onChange={(e) => setDensity(e.target.value as any)}>
      <option value="compact">Compact</option>
      <option value="standard">Standard</option>
      <option value="comfortable">Comfortable</option>
    </select>
  );
}
```

`ComponentDensity` має значення `'compact' | 'standard' | 'comfortable'`. Таблиці, списки та форми реагують на неї через токени відступів теми.

## Макети автентифікації {#auth-layouts}

Існує три оболонки для автентифікації. Вони мають спільний шаблон заголовка з посиланням на довідку, але відрізняються оформленням форми. Жодна з них не потребує `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Форма в центрованій картці на легкому градієнті — варіант за замовчуванням для входу, реєстрації, скидання пароля та підтвердження.

```tsx
import { AuthCenteredLayout } from '@omnitron-dev/prism/layouts';

function SignInPage() {
  return (
    <AuthCenteredLayout logo={<Logo />}>
      <SignInForm />
    </AuthCenteredLayout>
  );
}
```

| Властивість | Тип | За замовчуванням |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Компаньйон: `AuthCenteredContent` — окрема обгортка картки (`children`, `maxWidth = 420`, `sx`) для створення власної центрованої оболонки.

### `<AuthSplitLayout>` {#authsplitlayout}

Розділений екран: панель із брендованою ілюстрацією ліворуч (прихована нижче `md`), форма праворуч. Містить вбудоване посилання на довідку в заголовку.

```tsx
import { AuthSplitLayout } from '@omnitron-dev/prism/layouts';

function SignInPage() {
  return (
    <AuthSplitLayout
      logo={<Logo />}
      title="Welcome to Platform"
      subtitle="Sign in to continue to your dashboard"
      illustration={<img src="/auth-illustration.svg" alt="" />}
    >
      <SignInForm />
    </AuthSplitLayout>
  );
}
```

| Властивість | Тип | За замовчуванням |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `title` | `string` | `'Welcome'` |
| `subtitle` | `string` | — |
| `illustration` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `480` |
| `illustrationSx` | `SxProps<Theme>` | — |
| `sx` | `SxProps<Theme>` | — |

Панель з ілюстрацією приховується нижче контрольної точки `md`; тоді форма займає всю ширину. Компаньйони `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) та `AuthSplitContent` (`children` / `maxWidth` / `sx`) дають змогу зібрати власний розділений макет.

### `<AuthSimpleLayout>` {#authsimplelayout}

Мінімалістична оболонка лише із заголовком з посиланням на довідку — для сторінок помилок (404 / 500), сторінок технічного обслуговування або компактних форм автентифікації.

```tsx
import { AuthSimpleLayout } from '@omnitron-dev/prism/layouts';

function NotFoundPage() {
  return (
    <AuthSimpleLayout logo={<Logo />} compact>
      <NotFoundContent />
    </AuthSimpleLayout>
  );
}
```

| Властивість | Тип | За замовчуванням |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

З `compact` вміст центрується у колонці шириною `448px`; інакше він заповнює `<Container maxWidth={maxWidth}>`. Компаньйон: `SimpleCompactContent` (`children` / `sx`) для самої компактної обгортки.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` автоматично монтує `LayoutProvider`. Використовуйте його напряму лише тоді, коли будуєте власну оболонку у стилі панелі керування з примітивів і потребуєте доступу до конфігурації макета та стану навігації.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Властивість | Тип | За замовчуванням |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` містить: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`), `sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`, `topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`), `drawerOpen`, `drawerWidth` та `compactLayout`.

### Хуки {#hooks}

| Хук | Повертає |
| ---- | ------- |
| `useLayoutContext()` | Повний контекст: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Викидає помилку поза межами `LayoutProvider`. |
| `useLayoutConfig()` | Лише поточний `LayoutConfig`. |
| `useSidenavVisible()` | `true` для `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` для `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` для заданого шляху (передайте `useLocation().pathname` з вашого маршрутизатора). |

```tsx
import { useLayoutContext } from '@omnitron-dev/prism/layouts';

function CollapseToggle() {
  const { config, toggleSidenavCollapse } = useLayoutContext();
  return (
    <IconButton onClick={toggleSidenavCollapse}>
      {config.sidenavCollapsed ? <MenuOpenIcon /> : <MenuIcon />}
    </IconButton>
  );
}
```

## Базові примітиви (власні оболонки) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="uk" />

Якщо жодна з готових оболонок не підходить, зберіть власну з базових примітивів. Компонента `<CoreLayout>` немає — `LayoutSection` є кореневим контейнером, `HeaderSection` є слотовим заголовком, а `MainSection` — це `<main>` із внутрішніми відступами.

```tsx
import {
  LayoutSection,
  MainSection,
  HeaderSection,
  Sidenav,
} from '@omnitron-dev/prism/layouts';

function CustomShell() {
  return (
    <LayoutSection
      headerSection={
        <HeaderSection
          slots={{ leftArea: <Logo />, rightArea: <UserMenu user={user} /> }}
        />
      }
      sidebarSection={<Sidenav navData={navData} />}
      footerSection={<Footer />}
    >
      <MainSection>
        <Outlet />
      </MainSection>
    </LayoutSection>
  );
}
```

### `LayoutSection` {#layoutsection}

| Властивість | Тип | Примітки |
| ---- | ---- | ----- |
| `headerSection` | `ReactNode` | Відображається вгорі |
| `sidebarSection` | `ReactNode` | Відображає flex-рядок із бічною панеллю та основним вмістом, якщо передано |
| `footerSection` | `ReactNode` | Відображається внизу основної колонки |
| `children` | `ReactNode` | Основний вміст |
| `cssVars` | `Record<string, string \| number>` | Перевизначає CSS-змінні макета |
| `sx` | `SxProps<Theme>` | — |

`MainSection` приймає лише `children` + `sx` (flex-колонка `<main>` із внутрішніми відступами).

### `HeaderSection` {#headersection}

Закріплена (sticky) панель `AppBar` на основі слотів з ефектом розмиття та підняття під час прокручування. Використовується всередині макетів панелі керування, а також розділених і простих макетів автентифікації; може використовуватися окремо.

| Властивість | Тип | За замовчуванням | Примітки |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` для кожного слота + `container` | — | Стилізація кожного слота |
| `disableSticky` | `boolean` | `false` | Використовувати `position="static"` |
| `disableOffset` | `boolean` | `false` | Вимкнути фоновий шар із розмиттям при прокручуванні |
| `disableElevation` | `boolean` | `false` | Вимкнути тінь при прокручуванні |
| `containerized` | `boolean` | `false` | Обгорнути панель інструментів у `Container` з обмеженою максимальною шириною |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Ширина контейнера, коли увімкнено `containerized` |
| `sx` | `SxProps<Theme>` | — | — |

Компаньйон `HeaderToolbar` (`children` / `sx`) — це чиста панель інструментів без обгортки `AppBar`.

### `UserMenu` {#usermenu}

Випадне меню облікового запису з аватаром-тригером, розроблене для слота `rightArea` у заголовку.

```tsx
import { UserMenu } from '@omnitron-dev/prism/layouts';

<UserMenu
  user={{ name: 'Ada Lovelace', email: 'ada@example.com', role: 'Admin' }}
  menuItems={[
    { key: 'profile', label: 'Profile', onClick: goToProfile },
    { key: 'logout', label: 'Sign out', destructive: true, onClick: signOut },
  ]}
  showEmail
/>
```

| Властивість | Тип | За замовчуванням |
| ---- | ---- | ------- |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (обов'язково) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Кожен `UserMenuItem` має вигляд `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Поєднання макетів в одному застосунку {#mixing-layouts-in-one-app}

Макети — це просто обгортки елементів маршрутів, а react-router 7 робить усе інше:

```tsx
<Routes>
  {/* Auth flow */}
  <Route element={<GuestGuard><AuthCenteredLayout logo={<Logo />}><Outlet /></AuthCenteredLayout></GuestGuard>}>
    <Route path="/sign-in" element={<SignInForm />} />
    <Route path="/sign-up" element={<SignUpForm />} />
  </Route>

  {/* Authenticated app */}
  <Route element={<AuthGuard><ConsoleShell /></AuthGuard>}>
    <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="/apps" element={<AppsPage />} />
  </Route>

  {/* Error pages */}
  <Route path="*" element={<AuthSimpleLayout logo={<Logo />} compact><NotFound /></AuthSimpleLayout>} />
</Routes>
```

(`ConsoleShell` — це обгортка `DashboardLayout`, показана на початку цієї сторінки; вона рендерить `<Outlet />` для відповідних дочірніх маршрутів.)

## Дивіться також {#see-also}

- [Блоки](./blocks.md) — композитні елементи, які часто розміщуються всередині макетів
- [Каталог компонентів](./components.md) — компоненти, що використовуються у власних макетах
- [Тема](./theme.md) — токени щільності та відступів
