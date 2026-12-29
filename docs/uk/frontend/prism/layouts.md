---
sidebar_position: 4
id: "uk/frontend/prism/layouts"
slug: "/uk/docs/frontend/prism/layouts"
title: "Макети"
description: "DashboardLayout, три макети автентифікації та базові примітиви компонування."
locale: "uk"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "88c2b81fe0d94375"
---

# Макети {#layouts}

Макети (layouts) — це компоненти оболонки сторінки: вони керують обрамленням інтерфейсу (бічною панеллю, заголовком, нижнім колонтитулом) і розміщують усередині вміст маршруту (зазвичай `<Outlet />` з react-router).

Усе розташовано під **єдиним** підшляхом `@omnitron-dev/prism/layouts`. Глибоких імпортів на кшталт `/layouts/dashboard`, `/layouts/auth` або `/layouts/core` **немає** — мапа `exports` пакета оголошує лише `./layouts`, тому глибокі імпорти не розпізнаватимуться.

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
| `DashboardLayout` | Повна оболонка застосунку — бічна / верхня / комбінована навігація + заголовок + вміст |
| `DashboardContent` | Обгортка вмісту з відступами для використання всередині `<main>` панелі керування |
| `PanelLayout` / `SidebarToggle` | Вкладена навігація з незалежним станом згортання та спільним боковим перемикачем |
| `Sidenav` / `MobileSidenav` | Десктопна / мобільна бічна панель (рендериться компонентом `DashboardLayout`) |
| `AuthCenteredLayout` | Оболонка автентифікації з центрованою карткою (вхід / реєстрація / скидання пароля) |
| `AuthSplitLayout` | Двоколонкова оболонка автентифікації (ілюстрація + форма) |
| `AuthSimpleLayout` | Мінімальна оболонка для автентифікації, сторінок помилок або технічного обслуговування |
| `LayoutProvider` | Провайдер контексту, що зберігає конфігурацію макета та стан навігації |
| `LayoutSection` / `MainSection` | Структурні примітиви для власних оболонок |
| `HeaderSection` / `HeaderToolbar` | Фіксований (sticky) заголовок на основі слотів |
| `UserMenu` | Випадне меню облікового запису з аватаром-тригером для `rightArea` заголовка |
| `LayoutGlobalStyles` | Допоміжний компонент глобальних CSS-змінних макета (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` — це внутрішній компонент, який `DashboardLayout` рендерить для режимів `'topnav'` і `'combo'`, і він не експортується з `@omnitron-dev/prism/layouts`.)

Єдиного компонента `<AuthLayout>` **немає** (існують лише _типи_ `AuthLayoutProps` / `AuthLayoutVariant`), так само як **немає** і `<CoreLayout>` — мінімальна оболонка складається з `LayoutSection` + `HeaderSection`, або ж використовується `AuthSimpleLayout`.

## Вторинна навігація з `<PanelLayout>` {#secondary-navigation-with-panellayout}

Використовуйте один `DashboardLayout` для всього застосунку та розміщуйте всередині нього `PanelLayout` для змісту корпусів, навігації документами, індексів графа чи інструментів адміністрування. Кожна панель може згортатися незалежно. Основний редактор залишається змонтованим, коли панель згортається або відкривається її мобільна шухляда. Передавайте панель як функцію, щоб забезпечити компактну навігацію зі збереженням того самого компонента та його стану. Звичайний React-вузол у згорнутому стані залишається змонтованим, але прихованим. Мобільні шухляди зберігають свій вміст між відкриттями.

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

`PanelLayout` не потребує маршрутизатора. `navigationKey` закриває мобільну шухляду після того, як хост змінює вибір; застосунки з маршрутизацією можуть передавати `useLocation().key`. Це не скидає налаштування для десктопу. Використовуйте окремі значення `persistKey` для бічної панелі застосунку та кожного типу вкладеної панелі.

| Властивість | Тип | За замовчуванням | Примітки |
| ----------- | --- | ---------------- | -------- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (обов'язково) | Вміст вторинної навігації |
| `title` | `string` | — (обов'язково) | Заголовок панелі та мобільної шухляди |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (обов'язково) | Підписи доступності для елементів керування |
| `children` | `ReactNode` | — (обов'язково) | Основний вміст робочої області |
| `defaultCollapsed` | `boolean` | `false` | Початковий стан згортання на десктопі |
| `persistKey` | `string` | — | Необов'язковий ключ збереження в сховищі налаштувань |
| `navigationKey` | `string \| number` | — | Закриває мобільну шухляду при зміні |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Ширина розгорнутої та компактної панелі (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Перевизначення висоти для вбудованих областей, як-от граф |
| `layoutQuery` | `Breakpoint` | `'md'` | Брейкпойнт десктопу для переходу між постійною панеллю та мобільною шухлядою |
| `offset` | `number` | `88` | Відступ зверху для фіксованого позиціювання (px) |
| `sx` | `SxProps<Theme>` | — | Стилі для зовнішнього контейнера |

`DocSidebar` підтримує `compact`, повні підказки та мітки доступності, ідентифікатор активного пункту призначення та необов'язкові значення `shortLabel` для елементів. Приховуйте допоміжні елементи пошуку замість їх розмонтування, коли важливо зберегти стан введення. Панель керування та вкладені панелі спільно використовують `SidebarToggle` (`collapsed`, `labels: { expand, collapse }`) і тематизований `Scrollbar`; стилізація смуг прокрутки також застосовується до вкладених областей переповнення через базові CSS-стилі Prism. За наявності точного вказівника повзунки з'являються при наведенні або фокусі з клавіатури всередині області без зміни розмітки. Сенсорне введення залишає видимими нативні елементи керування; режим примусових кольорів (forced-colors) зберігає нативні кольори та розміри.

Компонент використовує нативні елементи керування MUI та спільне сховище налаштувань Prism, включно з резервним механізмом на випадок збою сховища. Вміст панелі може перемонтовуватися при перетині мобільного брейкпойнта; виносьте довговічні чернетки та стан пошуку до компонента-власника відповідної функції.

`DashboardLayout.labels` локалізує відкриття та закриття навігації, згортання й розгортання, основний орієнтир (landmark) та посилання переходу до основного вмісту (skip link). `slotProps.main.id` і `className` інтегруються з керуванням фокусом і навігацією за фрагментами у застосунку. Його мобільна шухляда закривається під час фактичної навігації маршрутизатора; згорнуті пункти призначення зберігають доступні назви та значення `aria-current`. Публічний вебсайт і робочий простір повинні рендерити окремі оболонки, а не розміщувати весь застосунок усередині обмеженого маркетингового контейнера.

## `<DashboardLayout>` {#dashboardlayout}

Оболонка консолі адміністратора / оператора. Вона обгортає своїх нащадків у
[`LayoutProvider`](#layoutprovider) та рендерить заголовок і бічну панель навігації (`sidenav`),
верхню панель навігації (`topnav`) або обидві — залежно від `initialConfig.navigationMenuType`
(за замовчуванням `'sidenav'`).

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
      { id: 'containers', title: 'Containers', path: '/containers', icon: <GridIcon /> },
      { id: 'nodes', title: 'Nodes', path: '/nodes', icon: <GridIcon /> },
      // Pre-filter navData by role/permission before passing it to DashboardLayout
      ...(isAdmin ? [{ id: 'settings', title: 'Settings', path: '/settings', icon: <CogIcon /> }] : []),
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

Для терміналів, редакторів та інфраструктурних консолей установіть `contentMode="workspace"`. Оболонка використовує `100dvh`, утримує заголовок і нижній колонтитул у межах доступної висоти та задає основній області `minHeight: 0` і приховане переповнення (`overflow: hidden`). Дочірні елементи мають використовувати flex-розміщення з `minHeight: 0` і `minWidth: 0`; прокручування розміщуйте на тій панелі, яка за нього відповідає. Щоб прокручувати звичайні сторінки всередині тієї самої оболонки, використовуйте `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Режим `document` за замовчуванням зберігає звичайне прокручування сторінки для інших застосунків.

### Властивості {#props}

| Властивість | Тип | За замовчуванням | Примітки |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Вміст сторінки (ваш `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Потік документа або обмежена областю перегляду оболонка, у якій панелі самостійно керують прокручуванням |
| `navData` | `LayoutNavData` | — | Дерево навігації — `LayoutNavSection[]` (див. нижче) |
| `headerSlots` | `HeaderSlots` | — | Вміст заголовка для кожного слота (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Логотип, що відображається на десктопній бічній панелі та всередині заголовка мобільної висувної панелі (передайте `headerSlots.leftArea`, щоб показати логотип у верхній панелі заголовка) |
| `compactLogo` | `ReactNode` | — | Компактний логотип, що відображається у згорнутих / мініпанелях навігації |
| `labels` | `Partial<DashboardLabels>` | — | Локалізовані мітки доступності для елементів керування навігацією оболонки |
| `footer` | `ReactNode` | — | Рендериться внизу основної колонки |
| `sidenavFooter` | `ReactNode` | — | Вміст нижнього колонтитула, закріплений усередині бічної панелі |
| `layoutQuery` | `Breakpoint` | `'lg'` | Контрольна точка, на рівні або вище якої відображається десктопна бічна панель і приховується мобільна висувна панель / кнопка меню |
| `initialConfig` | `Partial<LayoutConfig>` | — | Початкова конфігурація макета (тип навігації, варіант бічної панелі, колір навігації, …) |
| `persistKey` | `string` | — | Якщо задано, згорнутий стан бічної панелі зберігається в `localStorage` за цим ключем. Використовуйте унікальний ключ для кожного макета (наприклад, `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` передається до `HeaderSection`; `main` приймає `{ id, className, sx, disablePadding, maxWidth }` |

Властивостей `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles` **не існує**. Заголовок формується через
`headerSlots`, логотип передається через `logo`, а навігація використовує `navData`.
Попередньо відфільтруйте `navData` за видимістю ролей/дозволів перед передачею до
`DashboardLayout` (стандартні елементи `Sidenav` / `Topnav` не перевіряють
`allowedRoles` або `allowedPermissions` автоматично; див.
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="Кнопка мобільного меню додається автоматично"}
Коли бічна панель активна, `DashboardLayout` вставляє кнопку-гамбургер
`<IconButton>` у слот `leftArea` заголовка нижче `layoutQuery` (вона
перемикає мобільну висувну панель). Вам не потрібно додавати її самостійно —
усе, що ви передасте в `headerSlots.leftArea`, рендериться **після** неї.
:::

### `LayoutNavData` {#layoutnavdata}

Навігація — це список **секцій**, кожна з яких має необов'язковий підзаголовок
і список елементів:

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

Бічна та верхня навігація підсвічують секцію для поточного шляху (`pathname`). Починаючи з Prism 0.4.15, внутрішнє посилання може містити фільтр або фрагмент і все одно позначати свою секцію як активну. Наприклад, посилання на `/projects/reports/apps?stack=dev` залишається підсвіченим на `/projects/reports/apps/dev/api`.

- **Точний збіг (Exact match)** порівнює сегменти шляху після видалення рядка запиту, фрагмента та кінцевого слеша.
- **`deepMatch`** за замовчуванням також зіставляє дочірні шляхи. Використовуйте `deepMatch: false` для оглядової сторінки робочого простору, щоб під час відкриття дочірнього розділу підсвічування переходило туди.
- **`selectionPrefix`** додає буквальний префікс для альтернативного URL. Пункт за адресою `/communities` може використовувати `selectionPrefix: '/c/'`, щоб залишатися активним на `/c/opensource`. Кінцевий слеш відрізняє цей префікс від `/calendar`.

`children`, `allowedRoles`, `allowedPermissions`, `badge` та `external` — це
поля метаданих на рівні типів у `LayoutNavItem` у версії `v0.4.43`: вбудовані
рендерери елементів `Sidenav`, `MobileSidenav` і `Topnav` відображають плоский список елементів і
**не** розгортають `children`, не перевіряють `allowedRoles`/`allowedPermissions` і не
рендерять атрибути `badge`/`external` автоматично. Попередньо відфільтруйте `navData` за
ролями/дозволами користувача перед передачею в `DashboardLayout`, або створіть
власний `Sidenav` за допомогою `renderNavItem` і `useNavActive(pathname).isNestedActive`,
якщо вам потрібні вкладені розгортувані групи.

### Поведінка {#behaviour}

- **Тип навігації** — `initialConfig.navigationMenuType` вибирає
  `'sidenav'` (за замовчуванням), `'topnav'` або `'combo'` (обидва). Sidenav і
  combo рендерять `Sidenav` + `MobileSidenav`; topnav і combo рендерять
  панель `Topnav`.
- **Варіанти бічної панелі** — `initialConfig.sidenavVariant` набуває значень `'default'`,
  `'mini'` або `'stacked'`; ширини беруться з `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). У `v0.4.43` `'stacked'` змінює лише ширину висувної панелі
  (вона не рендерить двоколонкову вторинну панель).
- **Адаптивність** — на рівні або вище `layoutQuery` відображається десктопна панель `Sidenav`,
  а основний вміст зміщується на ширину висувної панелі; нижче неї бічна панель
  перетворюється на висувну панель `MobileSidenav`, яка перемикається вбудованою
  кнопкою меню в заголовку. `MobileSidenav` визначає контрольні точки через
  `useTheme()` (працює як із власною темою, так і зі стандартною темою MUI),
  закривається з `transitionDuration: 0` (негайно звільняючи
  пастку фокусу модального вікна та блокування прокручування `body`), коли область перегляду розширюється до
  `layoutQuery` або активний `prefers-reduced-motion`, і закривається у звичайному режимі
  під час зміни маршруту на мобільних пристроях.
- **Збереження згорнутого стану** — перемикання згорнутого стану зберігається в сховищі
  налаштувань за ключем `persistKey` (і відновлюється під час монтування). Без
  `persistKey` згорнутий стан зберігається лише в пам'яті.
- **Доступність** — рендерить `SkipLink` до `#main-content`,
  орієнтир `role="main"` та ARIA-мітки для заголовка / навігації.

### `DashboardContent` {#dashboardcontent}

Необов'язкова обгортка з відступами для вмісту, що рендериться всередині `<main>` панелі керування
(зручно, коли ви не передаєте `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Властивість | Тип | За замовчуванням |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Щільність макета {#layout-density}

Щільність — це параметр у сховищі налаштувань Prism, а не властивість макета;
читайте/записуйте його за допомогою `useSettingsStore`:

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

`ComponentDensity` має значення `'compact' | 'standard' | 'comfortable'`. Таблиці,
списки та форми реагують на нього через токени відступів теми.

## Макети автентифікації {#auth-layouts}

Існує три оболонки для автентифікації. `AuthSplitLayout` і `AuthSimpleLayout` спільно використовують
заголовок із посиланням на довідку (`showHelp`, `helpUrl`, `helpText`, `settingsButton`), тоді як
`AuthCenteredLayout` рендерить лише необов'язковий логотип у куті та центровану картку.
Жодна з них не потребує `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Центрована картка форми на легкому градієнті — стандартний варіант для входу /
реєстрації / скидання пароля / підтвердження.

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

Супутній компонент: `AuthCenteredContent` — автономна обгортка-картка
(`children`, `maxWidth = 420`, `sx`) для побудови власної центрованої оболонки.

### `<AuthSplitLayout>` {#authsplitlayout}

Розділений екран: брендована панель з ілюстрацією ліворуч (прихована нижче `md`),
форма праворуч. Містить вбудоване посилання на довідку в заголовку.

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

Панель з ілюстрацією приховується нижче контрольної точки `md`; тоді форма
займає всю ширину. Супутні компоненти `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) та `AuthSplitContent`
(`children` / `maxWidth` / `sx`) дають змогу зібрати власний розділений макет.

### `<AuthSimpleLayout>` {#authsimplelayout}

Мінімальна оболонка лише із заголовком із посиланням на довідку — для сторінок помилок (404 /
500), сторінок технічного обслуговування або компактних форм автентифікації.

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

З параметром `compact` вміст центрується в колонці завширшки `448px`; інакше він
заповнює `<Container maxWidth={maxWidth}>`. Супутній компонент:
`SimpleCompactContent` (`children` / `sx`) для самої компактної обгортки.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` монтує `LayoutProvider` автоматично. Використовуйте його напряму
лише тоді, коли створюєте власну оболонку в стилі панелі керування з примітивів
і вам потрібен доступ до конфігурації макета та стану навігації.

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
`drawerOpen`, `drawerWidth` і `compactLayout`.

### Хуки {#hooks}

| Хук | Повертає |
| ---- | ------- |
| `useLayoutContext()` | Повний контекст: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Викидає помилку поза `LayoutProvider`. |
| `useLayoutConfig()` | Лише поточний `LayoutConfig`. |
| `useSidenavVisible()` | `true` для `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` для `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` для заданого `pathname` (передайте `useLocation().pathname` з вашого маршрутизатора). |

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

Якщо жодна з готових оболонок не підходить, скомпонуйте власну з базових примітивів. Компонента `<CoreLayout>` немає — кореневим контейнером слугує `LayoutSection`, заголовком зі слотами є `HeaderSection`, а `MainSection` — це `<main>` із внутрішніми відступами.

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
| `sidebarSection` | `ReactNode` | Відображає flex-рядок бічної панелі та основної області за наявності |
| `footerSection` | `ReactNode` | Відображається внизу основної колонки |
| `children` | `ReactNode` | Основний вміст |
| `cssVars` | `Record<string, string \| number>` | Перевизначення CSS-змінних макета |
| `sx` | `SxProps<Theme>` | — |

`MainSection` приймає лише `children` та `sx` (flex-колонка `<main>` із внутрішніми відступами).

### `HeaderSection` {#headersection}

Фіксований `AppBar` на основі слотів з ефектом розмиття та підняття під час прокручування. Використовується всередині макетів панелі керування та розділеного або простого макета автентифікації; можна також використовувати окремо.

| Властивість | Тип | За замовчуванням | Примітки |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | послотові `SxProps` + `container` + `toolbar` | — | Стилізація кожного слота, контейнера або панелі інструментів |
| `disableSticky` | `boolean` | `false` | Використовувати `position="static"` |
| `disableOffset` | `boolean` | `false` | Вимкнути фоновий шар із розмиттям під час прокручування |
| `disableElevation` | `boolean` | `false` | Вимкнути тінь під час прокручування |
| `containerized` | `boolean` | `false` | Обгорнути панель інструментів у `Container` з обмеженою максимальною шириною |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Ширина контейнера, якщо `containerized` увімкнено |
| `sx` | `SxProps<Theme>` | — | — |

Супутній компонент `HeaderToolbar` (`children` / `sx`) — це чиста панель інструментів без обгортки `AppBar`.

### `UserMenu` {#usermenu}

Випадне меню облікового запису з аватаром-перемикачем, призначене для області `rightArea` у заголовку.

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
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Кожен елемент `UserMenuItem` має структуру `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Поєднання макетів в одному застосунку {#mixing-layouts-in-one-app}

Макети — це просто обгортки елементів маршрутів, а все інше бере на себе react-router 7. Під час використання `AuthGuard` та `GuestGuard` із `@omnitron-dev/prism/auth` (або `@omnitron-dev/prism/blocks`) передайте свій хук `useAuth`; якщо ж ви імпортуєте прив'язані до контексту захисники з `@omnitron-dev/netron-react/auth`, `useAuth` зчитується з `<AuthProvider>` автоматично:

```tsx
<Routes>
  {/* Auth flow */}
  <Route
    element={
      <GuestGuard useAuth={useAuth}>
        <AuthCenteredLayout logo={<Logo />}>
          <Outlet />
        </AuthCenteredLayout>
      </GuestGuard>
    }
  >
    <Route path="/sign-in" element={<SignInForm />} />
    <Route path="/sign-up" element={<SignUpForm />} />
  </Route>

  {/* Authenticated app */}
  <Route element={<AuthGuard useAuth={useAuth}><ConsoleShell /></AuthGuard>}>
    <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="/apps" element={<AppsPage />} />
  </Route>

  {/* Error pages */}
  <Route path="*" element={<AuthSimpleLayout logo={<Logo />} compact><NotFound /></AuthSimpleLayout>} />
</Routes>
```

(`ConsoleShell` — це обгортка `DashboardLayout`, показана на початку цієї сторінки; вона рендерить `<Outlet />` для відповідних дочірніх маршрутів.)

## Дивіться також {#see-also}

- [Блоки](./blocks.md) — композитні компоненти, які часто розміщуються всередині макетів
- [Каталог компонентів](./components.md) — компоненти, що використовуються у власних макетах
- [Тема](./theme.md) — токени щільності та відступів
