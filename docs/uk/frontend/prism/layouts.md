---
sidebar_position: 4
id: "uk/frontend/prism/layouts"
slug: "/uk/docs/frontend/prism/layouts"
title: "Макети"
description: "DashboardLayout, три макети автентифікації та базові примітиви макета."
locale: "uk"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "038d045f41720dd7"
---

# Макети {#layouts}

Макети — це компоненти оболонки сторінки: вони відповідають за каркас інтерфейсу (бічну панель, шапку, нижній колонтитул) і вставляють у відповідний слот вміст вашого маршруту (зазвичай `<Outlet />` з react-router).

Усе розміщено під **єдиним** підшляхом — `@omnitron-dev/prism/layouts`. Глибоких імпортів `/layouts/dashboard`, `/layouts/auth` або `/layouts/core` **не існує** — мапа `exports` пакета оголошує лише `./layouts`, тому глибокі імпорти не розв’язуватимуться.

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
| ------- | ----------- |
| `DashboardLayout` | Повна оболонка застосунку — бічна панель (`sidenav`) / верхня панель (`topnav`) / комбінована навігація + шапка + вміст |
| `DashboardContent` | Обгортка вмісту з відступами для використання всередині `<main>` панелі керування |
| `PanelLayout` / `SidebarToggle` | Вкладена навігація з незалежним станом згортання та спільним крайовим елементом керування |
| `Sidenav` / `MobileSidenav` | Десктопна / мобільна бічна панель (рендериться компонентом `DashboardLayout`) |
| `AuthCenteredLayout` | Оболонка автентифікації з центрованою карткою (вхід / реєстрація / скидання пароля) |
| `AuthSplitLayout` | Оболонка автентифікації з розділеним екраном (ілюстрація + форма) |
| `AuthSimpleLayout` | Мінімальна оболонка для автентифікації, сторінок помилок або обслуговування |
| `LayoutProvider` | Провайдер контексту, що зберігає конфігурацію макета та стан навігації |
| `LayoutSection` / `MainSection` | Структурні примітиви для власних оболонок |
| `HeaderSection` / `HeaderToolbar` | Фіксована шапка на основі слотів |
| `UserMenu` | Випадне меню облікового запису з аватаром-тригером для `rightArea` шапки |

Єдиного компонента `<AuthLayout>` **немає** (є лише _тип_ `AuthLayoutProps` / `AuthLayoutVariant`), як і немає `<CoreLayout>` — мінімальна оболонка складається з `LayoutSection` + `HeaderSection`, або ви можете використати `AuthSimpleLayout`.

## Вторинна навігація з `<PanelLayout>` {#secondary-navigation-with-panellayout}

Використовуйте один `DashboardLayout` застосунку та розміщуйте `PanelLayout` усередині нього для змісту корпусу, навігації документами, індексів графів або інструментів адміністрування. Кожна панель може згортатися незалежно. Основний редактор залишається змонтованим, коли панель згортається або відкривається її мобільна висувна панель. Рендерте панель як функцію, щоб забезпечити компактну навігацію зі збереженням того самого компонента та його стану. Звичайний вузол React залишається змонтованим, але прихованим у згорнутому стані. Мобільні висувні панелі зберігають свій вміст між відкриттями.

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

`PanelLayout` не потребує маршрутизатора. `navigationKey` закриває мобільну висувну панель після того, як хост змінює вибір; застосунки на основі маршрутів можуть передавати `useLocation().key`. Це не скидає налаштування для десктопу. Використовуйте окремі значення `persistKey` для бічної панелі застосунку та кожного виду вкладеної панелі. Типова десктопна точка зламу (breakpoint) — `md`, розгорнута ширина — 264 px, а зміщення фіксації (sticky offset) — 88 px. Компактна рейка має ширину 64 px. Її висота однакова в обох режимах: типово `calc(100dvh - (offset + 24px))`. За потреби перевизначте `height` для вбудованих поверхонь, як-от граф, а також `collapsedWidth`, `layoutQuery`, `width`, `offset` і `sx`. `DocSidebar` підтримує `compact`, повні підказки та мітки доступності, ідентифікацію активного призначення й опційні значення `shortLabel` для елементів. Приховуйте допоміжні елементи керування пошуком замість того, щоб розмонтовувати їх, коли важливо зберегти стан вводу. Панель керування та вкладені панелі спільно використовують `SidebarToggle` і стилізований за темою `Scrollbar`; стилізація смуги прокрутки також застосовується до вкладених областей переповнення через CSS-базис Prism. Для точного вказівника повзунки з’являються при наведенні або фокусі з клавіатури всередині області без зміни макета. Сенсорне введення зберігає видимість нативних елементів керування; режим примусових кольорів (forced-colors) зберігає нативні кольори та розміри.

Він використовує нативні елементи керування MUI та спільне сховище налаштувань Prism, включно з його резервним механізмом на випадок збою сховища. Вміст панелі може перемонтуватися при перетині мобільної точки зламу; виносьте довготривалі чернетки та стан пошуку у функціональний модуль-власник.

`DashboardLayout.labels` локалізує відкриття/закриття навігації, згортання/розгортання, головний орієнтир і посилання переходу до основного вмісту. `slotProps.main.id` і `className` інтегруються з керуванням фокусом і навігацією за фрагментами в застосунку. Його мобільна висувна панель закривається при фактичному переході маршрутизатора; згорнуті пункти призначення зберігають доступні назви та значення `aria-current`. Публічний вебсайт і робочий простір повинні рендерити окремі оболонки, а не розміщувати весь застосунок усередині обмеженого маркетингового контейнера.

## `<DashboardLayout>` {#dashboardlayout}

Оболонка консолі адміністратора / оператора. Вона обгортає своїх нащадків у [`LayoutProvider`](#layoutprovider) і рендерить шапку плюс бічну панель (`sidenav`), верхню панель (`topnav`) або обидві — залежно від `initialConfig.navigationMenuType` (типово `'sidenav'`).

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

Для терміналів, редакторів та інфраструктурних консолей установіть `contentMode="workspace"`. Оболонка використовує `100dvh`, утримує шапку та нижній колонтитул у межах доступної висоти й задає для основної області `minHeight: 0` та приховане переповнення (`overflow: hidden`). Дочірні елементи повинні використовувати flex-розміщення з `minHeight: 0` і `minWidth: 0`; прокручування розміщуйте на тій панелі, яка за нього відповідає. Щоб прокручувати звичайні сторінки всередині тієї самої оболонки, використовуйте `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Типовий режим `document` зберігає звичайне прокручування сторінки для інших застосунків.

### Властивості {#props}

| Властивість | Тип | Типово | Примітки |
| ----------- | --- | ------ | -------- |
| `children` | `ReactNode` | — | Вміст сторінки (ваш `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Документний потік або обмежена областю перегляду оболонка, панелі якої самі керують прокручуванням |
| `navData` | `LayoutNavData` | — | Дерево навігації — `LayoutNavSection[]` (див. нижче) |
| `headerSlots` | `HeaderSlots` | — | Вміст шапки для кожного слота (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Логотип, що відображається в бічній панелі (і в лівому слоті мобільної шапки) |
| `footer` | `ReactNode` | — | Рендериться внизу основної колонки |
| `sidenavFooter` | `ReactNode` | — | Вміст нижньої частини, закріплений усередині бічної панелі |
| `layoutQuery` | `Breakpoint` | `'lg'` | Точка зламу, починаючи з якої відображається десктопна бічна панель, а мобільна висувна панель і кнопка меню приховуються |
| `initialConfig` | `Partial<LayoutConfig>` | — | Початкова конфігурація макета (тип навігації, варіант бічної панелі, колір навігації тощо) |
| `persistKey` | `string` | — | Якщо задано, стан згортання бічної панелі зберігається в `localStorage` за цим ключем. Використовуйте унікальний ключ для кожного макета (наприклад, `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` передається до `HeaderSection`; `main` приймає `{ sx, disablePadding, maxWidth }` |

Властивостей `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles` **не існує**. Шапка формується через `headerSlots`; логотип передається через `logo`; навігація використовує `navData`; а видимість елементів навігації задається для кожного елемента окремо за допомогою `allowedRoles` / `allowedPermissions` (див. [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Кнопка мобільного меню додається автоматично"}
Коли бічна панель активна, `DashboardLayout` автоматично вставляє кнопку-гамбургер `<IconButton>` у `leftArea` шапки нижче точки зламу `layoutQuery` (вона перемикає мобільну висувну панель). Вам не потрібно додавати її самостійно — усе, що ви передасте в `headerSlots.leftArea`, рендериться **після** неї.
:::

### `LayoutNavData` {#layoutnavdata}

Навігація — це список **розділів**, кожен з яких має опційний підзаголовок і список елементів:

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

Бічна панель і верхня навігація підсвічують розділ для поточного шляху (`pathname`). Починаючи з Prism 0.4.15, внутрішнє посилання може містити фільтр або фрагмент і все одно позначати свій розділ як активний. Наприклад, посилання `/projects/reports/apps?stack=dev` залишається підсвіченим на `/projects/reports/apps/dev/api`.

- **Точний збіг** порівнює сегменти шляху після видалення рядка запиту, фрагмента та кінцевого слеша.
- **`deepMatch`** також типово зіставляє дочірні шляхи. Використовуйте `deepMatch: false` для огляду робочого простору, щоб під час відкриття дочірнього розділу підсвічування переміщувалося туди.
- **`selectionPrefix`** додає буквальний префікс для альтернативного URL. Запис на `/communities` може використовувати `selectionPrefix: '/c/'`, щоб залишатися активним на `/c/opensource`. Кінцевий слеш відрізняє цей префікс від `/calendar`.

Елементи з `children` рендеряться як групи, що розгортаються вбудовано; батьківський елемент залишається підсвіченим, коли активний один із його нащадків.

### Поведінка {#behaviour}

- **Тип навігації** — `initialConfig.navigationMenuType` обирає `'sidenav'` (типово), `'topnav'` або `'combo'` (обидва). Режими `sidenav` і `combo` рендерять `Sidenav` + `MobileSidenav`; режими `topnav` і `combo` рендерять панель `Topnav`.
- **Варіанти бічної панелі** — `initialConfig.sidenavVariant` набуває значень `'default'`, `'mini'` або `'stacked'`; ширина береться з `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Адаптивність** — на точці зламу `layoutQuery` і вище відображається десктопна `Sidenav`, а основний вміст зміщується на ширину висувної панелі; нижче цієї точки бічна панель перетворюється на висувну панель `MobileSidenav`, яка перемикається доданою кнопкою меню в шапці.
- **Збереження стану згортання** — перемикання згортання зберігається у сховищі налаштувань за ключем `persistKey` (і відновлюється під час монтування). Без `persistKey` стан згортання зберігається лише в пам’яті.
- **Доступність** — рендерить `SkipLink` до `#main-content`, орієнтир `role="main"` та ARIA-мітки для шапки й навігації.

### `DashboardContent` {#dashboardcontent}

Опційна обгортка з відступами для вмісту, що рендериться всередині `<main>` панелі керування (зручна, коли ви не передаєте `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Властивість | Тип | Типово |
| ----------- | --- | ------ |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Щільність макета {#layout-density}

Щільність — це налаштування у сховищі налаштувань Prism, а не властивість макета; читайте й змінюйте його через `useSettingsStore`:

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

`ComponentDensity` має тип `'compact' | 'standard' | 'comfortable'`. Таблиці, списки та форми реагують на це значення через токени відступів теми.

## Макети автентифікації {#auth-layouts}

Існують три оболонки автентифікації. Вони використовують спільний патерн шапки з посиланням на довідку, але відрізняються способом оформлення форми. Жодна з них не потребує `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Форма в центрованій картці на легкому градієнті — типовий варіант для входу / реєстрації / скидання пароля / підтвердження.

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

| Властивість | Тип | Типово |
| ----------- | --- | ------ |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Супутній компонент: `AuthCenteredContent` — окрема обгортка-картка (`children`, `maxWidth = 420`, `sx`) для побудови власної центрованої оболонки.

### `<AuthSplitLayout>` {#authsplitlayout}

Розділений екран: брендована панель з ілюстрацією ліворуч (приховується нижче `md`), форма праворуч. Містить вбудоване посилання на довідку в шапці.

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

| Властивість | Тип | Типово |
| ----------- | --- | ------ |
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

Панель з ілюстрацією приховується нижче точки зламу `md`; тоді форма займає всю ширину. Супутні компоненти `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) та `AuthSplitContent` (`children` / `maxWidth` / `sx`) дають змогу зібрати власний розділений макет.

### `<AuthSimpleLayout>` {#authsimplelayout}

Мінімальна оболонка лише з шапкою та посиланням на довідку — для сторінок помилок (404 / 500), сторінок технічного обслуговування або компактних форм автентифікації.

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

| Властивість | Тип | Типово |
| ----------- | --- | ------ |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

З параметром `compact` вміст центрується в колонці шириною `448px`; інакше він заповнює `<Container maxWidth={maxWidth}>`. Супутній компонент: `SimpleCompactContent` (`children` / `sx`) для самої компактної обгортки.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` монтує `LayoutProvider` за вас. Використовуйте його напряму лише тоді, коли будуєте власну оболонку у стилі панелі керування з примітивів і потребуєте доступу до конфігурації макета та стану навігації.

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

`LayoutConfig` містить: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth` та `compactLayout`.

### Хуки {#hooks}

| Хук | Повертає |
| ---- | ------- |
| `useLayoutContext()` | Повний контекст: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Викидає помилку поза `LayoutProvider`. |
| `useLayoutConfig()` | Лише поточний `LayoutConfig`. |
| `useSidenavVisible()` | `true` для `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` для `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` для заданого шляху (передайте `useLocation().pathname` із вашого маршрутизатора). |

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

Якщо жодна з готових оболонок не підходить, зберіть власну з базових примітивів. Окремого `<CoreLayout>` немає — `LayoutSection` є кореневим контейнером, `HeaderSection` — заголовком зі слотами, а `MainSection` — елементом `<main>` із внутрішніми відступами.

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
| `sidebarSection` | `ReactNode` | За наявності відображає гнучкий рядок із бічною панеллю та основною областю |
| `footerSection` | `ReactNode` | Відображається внизу основної колонки |
| `children` | `ReactNode` | Основний вміст |
| `cssVars` | `Record<string, string \| number>` | Перевизначення CSS-змінних макета |
| `sx` | `SxProps<Theme>` | — |

`MainSection` приймає лише `children` + `sx` (флекс-колонка `<main>` із внутрішніми відступами).

### `HeaderSection` {#headersection}

Фіксована (`sticky`) панель `AppBar` на основі слотів з ефектом розмиття та підняття під час прокручування. Використовується всередині макетів панелі керування та розділених/простих макетів автентифікації; також може використовуватися окремо.

| Властивість | Тип | За замовчуванням | Примітки |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` для кожного слота + `container` | — | Стилізація кожного слота |
| `disableSticky` | `boolean` | `false` | Використовувати `position="static"` |
| `disableOffset` | `boolean` | `false` | Вимкнути фоновий шар розмиття при прокручуванні |
| `disableElevation` | `boolean` | `false` | Вимкнути тінь при прокручуванні |
| `containerized` | `boolean` | `false` | Обгорнути панель інструментів у `Container` з максимальною шириною |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Ширина контейнера, коли увімкнено `containerized` |
| `sx` | `SxProps<Theme>` | — | — |

Супутній компонент `HeaderToolbar` (`children` / `sx`) — це базова панель інструментів без обгортки `AppBar`.

### `UserMenu` {#usermenu}

Випадне меню облікового запису з кнопкою-аватаром, призначене для слота `rightArea` у заголовку.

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

Макети — це просто обгортки для елементів маршрутів, а решту обробляє react-router 7:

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

(`ConsoleShell` — це обгортка над `DashboardLayout`, показана на початку цієї сторінки; вона рендерить `<Outlet />` для відповідних дочірніх маршрутів.)

## Дивіться також {#see-also}

- [Блоки](./blocks.md) — складені компоненти, які часто розміщуються всередині макетів
- [Каталог компонентів](./components.md) — компоненти, що використовуються у власних макетах
- [Тема](./theme.md) — токени щільності та відступів
