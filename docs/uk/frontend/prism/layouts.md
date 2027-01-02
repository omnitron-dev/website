---
sidebar_position: 4
id: "uk/frontend/prism/layouts"
slug: "/uk/docs/frontend/prism/layouts"
title: "Макети"
description: "DashboardLayout + три макети автентифікації + базові примітиви макетів."
locale: "uk"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "e63409b3ca8418f1"
---

# Макети {#layouts}

Макети — це компоненти оболонки сторінки: вони відповідають за інтерфейсну рамку (бічну панель, заголовок, нижній колонтитул) і вставляють у неї вміст вашого маршруту (зазвичай `<Outlet />` з react-router).

Усе розміщено під **єдиним** підшляхом — `@omnitron-dev/prism/layouts`.
Глибоких імпортів на кшталт `/layouts/dashboard`, `/layouts/auth` або `/layouts/core` **не існує** — карта `exports` пакета оголошує лише `./layouts`, тому глибокі імпорти не розв’язуватимуться.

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
| `DashboardLayout` | Повна оболонка застосунку — бічна панель / верхня панель / комбінована навігація + заголовок + вміст |
| `DashboardContent` | Обгортка вмісту з відступами для використання всередині `<main>` панелі керування |
| `PanelLayout` / `SidebarToggle` | Вкладена навігація з незалежним станом згортання та спільним крайовим елементом керування |
| `Sidenav` / `MobileSidenav` | Десктопна / мобільна бічна панель (рендериться компонентом `DashboardLayout`) |
| `AuthCenteredLayout` | Оболонка автентифікації з центрованою карткою (вхід / реєстрація / скидання пароля) |
| `AuthSplitLayout` | Розділена на дві частини оболонка автентифікації (ілюстрація + форма) |
| `AuthSimpleLayout` | Мінімалістична оболонка автентифікації / помилки / технічного обслуговування |
| `LayoutProvider` | Провайдер контексту, що зберігає конфігурацію макета та стан навігації |
| `LayoutSection` / `MainSection` | Структурні примітиви для власних оболонок |
| `HeaderSection` / `HeaderToolbar` | Закріплений заголовок на основі слотів |
| `UserMenu` | Випадне меню облікового запису з аватаром-тригером для `rightArea` заголовка |
| `LayoutGlobalStyles` | Допоміжний компонент глобальних CSS-змінних макета (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` — це внутрішній компонент, який `DashboardLayout` рендерить для режимів `'topnav'` і `'combo'`, і він не експортується з `@omnitron-dev/prism/layouts`.)

Єдиного компонента `<AuthLayout>` **не існує** (є лише _тип_ `AuthLayoutProps` / `AuthLayoutVariant`), і так само **немає** `<CoreLayout>` — мінімалістичну оболонку складають із `LayoutSection` + `HeaderSection` або використовують `AuthSimpleLayout`.

## Вторинна навігація з `<PanelLayout>` {#secondary-navigation-with-panellayout}

Використовуйте один `DashboardLayout` застосунку та розміщуйте всередині нього `PanelLayout` для змісту корпусу, навігації документами, індексів графів або інструментів адміністрування. Кожна панель може згортатися незалежно. Основний редактор залишається змонтованим, коли панель згортається або відкривається її мобільна висувна панель. Передайте панель як функцію, щоб забезпечити компактну навігацію зі збереженням того самого компонента та його стану. Звичайний React-вузол у згорнутому стані залишається змонтованим, але прихованим. Мобільні висувні панелі зберігають свій вміст між відкриттями.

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

`PanelLayout` не потребує маршрутизатора. `navigationKey` закриває мобільну висувну панель після того, як хост змінює вибір; застосунки на основі маршрутів можуть передавати `useLocation().key`. Це не скидає десктопні налаштування. Використовуйте різні значення `persistKey` для бічної панелі застосунку та кожного типу вкладеної панелі.

| Властивість | Тип | За замовчуванням | Примітки |
| ----------- | --- | ---------------- | -------- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (обов’язково) | Вміст вторинної навігації |
| `title` | `string` | — (обов’язково) | Заголовок панелі та мобільної висувної панелі |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (обов’язково) | Доступні підписи елементів керування |
| `children` | `ReactNode` | — (обов’язково) | Вміст основної робочої області |
| `defaultCollapsed` | `boolean` | `false` | Початковий стан згортання на десктопі |
| `persistKey` | `string` | — | Необов’язковий ключ збереження в сховищі налаштувань |
| `navigationKey` | `string` | — | Закриває мобільну висувну панель при зміні |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Ширина розгорнутої та компактної панелей (пкс) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Перевизначення для вбудованих поверхонь, наприклад графа |
| `layoutQuery` | `Breakpoint` | `'md'` | Точка зламу для переходу між постійною десктопною панеллю та мобільною висувною панеллю |
| `offset` | `number` | `88` | Верхній відступ закріплення (пкс) |
| `sx` | `SxProps<Theme>` | — | Стилі зовнішнього контейнера |

`DocSidebar` підтримує режим `compact`, повні підказки та підписи доступності, ідентифікацію активного пункту призначення та необов’язкові значення `shortLabel` для елементів. Приховуйте допоміжні елементи пошуку замість їх розмонтування, коли важливо зберегти стан введеного тексту. Панель керування та вкладені панелі спільно використовують `SidebarToggle` (`collapsed`, `labels: { expand, collapse }`) і тематизований `Scrollbar`; стилізація смуг прокрутки також застосовується до вкладених областей переповнення через базові CSS-стилі Prism. На точних пристроях вказування повзунки з’являються при наведенні курсора або фокусі клавіатури всередині області без зміни макета. Сенсорне введення залишає нативні елементи керування видимими; режим forced-colors зберігає нативні кольори та розміри.

Він використовує нативні елементи керування MUI та спільне сховище налаштувань Prism, включно з його резервним механізмом на випадок збою сховища. Тіло панелі може перемонтажуватися при перетині мобільної точки зламу; виносьте довговічні чернетки та стан пошуку у відповідний батьківський модуль.

`DashboardLayout.labels` локалізує відкриття/закриття навігації, згортання/розгортання, основний орієнтир і посилання переходу до вмісту. `slotProps.main.id` і `className` інтегруються з фокусом застосунку та навігацією за фрагментами. Його мобільна висувна панель закривається при фактичному переході маршрутизатора; згорнуті пункти призначення зберігають доступні назви та значення `aria-current`. Публічний вебсайт і робочий простір мають рендерити окремі оболонки, а не розміщувати весь застосунок усередині обмеженого маркетингового контейнера.

## `<DashboardLayout>` {#dashboardlayout}

Оболонка адміністративної / операторської консолі. Вона обгортає дочірні елементи в [`LayoutProvider`](#layoutprovider) і рендерить заголовок, а також бічну навігацію, верхню навігацію або обидві — залежно від `initialConfig.navigationMenuType` (`'sidenav'` за замовчуванням).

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

Для терміналів, редакторів та інфраструктурних консолей задайте `contentMode="workspace"`. Оболонка використовує `100dvh`, утримує заголовок і нижній колонтитул у межах доступної висоти та задає основній області `minHeight: 0` і приховане переповнення. Дочірні елементи мають використовувати flex-розміри з `minHeight: 0` і `minWidth: 0`; прокручування розміщуйте на тій панелі, яка за нього відповідає. Щоб прокручувати звичайні сторінки всередині тієї самої оболонки, використовуйте `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Режим `document` за замовчуванням зберігає звичайне прокручування сторінки для інших застосунків.

### Властивості {#props}

| Властивість | Тип | За замовчуванням | Примітки |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Вміст сторінки (ваш `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Потік документа або оболонка, обмежена областю перегляду, панелі якої самі керують прокручуванням |
| `navData` | `LayoutNavData` | — | Дерево навігації — `LayoutNavSection[]` (див. нижче) |
| `headerSlots` | `HeaderSlots` | — | Вміст заголовка для кожного слота (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Логотип, що відображається в настільній бічній навігації та всередині заголовка мобільного висувного меню (передайте `headerSlots.leftArea`, щоб показати логотип у верхній панелі заголовка) |
| `compactLogo` | `ReactNode` | — | Компактний логотип, що відображається у згорнутих / міні-панелях навігації |
| `labels` | `Partial<DashboardLabels>` | — | Локалізовані мітки доступності для елементів керування навігацією оболонки |
| `footer` | `ReactNode` | — | Рендериться внизу основної колонки |
| `sidenavFooter` | `ReactNode` | — | Вміст нижнього колонтитула, закріплений усередині бічної навігації |
| `layoutQuery` | `Breakpoint` | `'lg'` | Контрольна точка, на рівні або вище якої відображається настільна бічна навігація, а мобільне висувне меню / кнопка меню приховуються |
| `initialConfig` | `Partial<LayoutConfig>` | — | Початкова конфігурація макета (тип навігації, варіант бічної навігації, колір навігації, …) |
| `persistKey` | `string` | — | Коли задано, згорнутий стан бічної навігації зберігається в `localStorage` за цим ключем. Використовуйте унікальний ключ для кожного макета (наприклад, `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` передається до `HeaderSection`; `main` приймає `{ id, className, sx, disablePadding, maxWidth }` |

Властивостей `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles` **немає**. Заголовок формується через `headerSlots`, логотип передається через `logo`, а навігація використовує `navData`. Попередньо фільтруйте `navData` за ролями та дозволами перед передачею до `DashboardLayout` (стандартні елементи `Sidenav` / `Topnav` не перевіряють `allowedRoles` або `allowedPermissions` автоматично; див. [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Кнопка мобільного меню додається автоматично"}
Коли активна бічна навігація, `DashboardLayout` вставляє кнопку-гамбургер `<IconButton>` у `leftArea` заголовка нижче `layoutQuery` (вона перемикає мобільне висувне меню). Вам не потрібно додавати її самостійно — усе, що ви передасте в `headerSlots.leftArea`, рендериться **після** неї.
:::

### `LayoutNavData` {#layoutnavdata}

Навігація — це список **розділів**, кожен із яких має необов'язковий підзаголовок і список елементів:

```typescript
type LayoutNavData = LayoutNavSection[];

interface LayoutNavSection {
  id: string;
  subheader?: string;       // group heading
  collapsible?: boolean;    // fold inactive multi-item sections with subheader in Sidenav/MobileSidenav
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
  current?: 'page' | 'location' | false; // explicit router-resolved aria-current override
  badge?: string | number;          // count / "new" indicator
  selectionPrefix?: string | string[]; // keep active across disjoint URL spaces
}
```

Бічна та верхня навігація підсвічують розділ для поточного шляху (`pathname`). Починаючи з Prism 0.4.15, внутрішнє посилання може містити фільтр або фрагмент і все одно позначати свій розділ як активний. Наприклад, посилання на `/projects/reports/apps?stack=dev` залишається підсвіченим на `/projects/reports/apps/dev/api`.

- **Точний збіг** порівнює сегменти шляху після видалення рядка запиту, фрагмента та кінцевого слеша.
- **`deepMatch`** за замовчуванням також зіставляє дочірні шляхи. Використовуйте `deepMatch: false` для огляду робочого простору, щоб відкриття дочірнього розділу переносило підсвічування туди.
- **`selectionPrefix`** додає буквальний префікс для альтернативного URL. Пункт на `/communities` може використовувати `selectionPrefix: '/c/'`, щоб залишатися активним на `/c/opensource`. Кінцевий слеш відрізняє цей префікс від `/calendar`.
- **`current`** (`'page' | 'location' | false`) дозволяє вибору, визначеному маршрутизатором, перевизначати вбудоване зіставлення шляхів (і встановлювати `aria-current`) узгоджено в `Sidenav`, `MobileSidenav` і `Topnav`.
- **`LayoutNavSection.collapsible: true`** згортає неактивні багатоелементні розділи, які оголошують `subheader` у `Sidenav` та `MobileSidenav` (спільно використовуючи стан відкриття в `LayoutContext`); активний розділ, одноелементні розділи та компактна панель лише з іконками залишаються розгорнутими.

`children`, `allowedRoles`, `allowedPermissions`, `badge` та `external` є полями метаданих на рівні типів у `LayoutNavItem` у `v0.4.51`: вбудовані рендерери елементів `Sidenav`, `MobileSidenav` і `Topnav` рендерять плоскі елементи і **не** розгортають `children`, не обчислюють `allowedRoles`/`allowedPermissions` і не відображають атрибути `badge`/`external` автоматично. Попередньо фільтруйте `navData` за ролями/дозволами користувача перед передачею до `DashboardLayout` або створіть власний `Sidenav` за допомогою `renderNavItem` і `useNavActive(pathname).isNestedActive`, коли вам потрібні вкладені розгортувані групи.

### Поведінка {#behaviour}

- **Тип навігації** — `initialConfig.navigationMenuType` вибирає `'sidenav'` (за замовчуванням), `'topnav'` або `'combo'` (обидва). `Sidenav` і `combo` рендерять `Sidenav` + `MobileSidenav`; `topnav` і `combo` рендерять панель `Topnav`.
- **Варіанти бічної навігації** — `initialConfig.sidenavVariant` може бути `'default'`, `'mini'` або `'stacked'`; ширина береться з `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`). У `v0.4.51` значення `'stacked'` змінює лише ширину панелі (воно не рендерить двоколонкову вторинну панель).
- **Адаптивність** — на рівні або вище `layoutQuery` відображається настільна `Sidenav`, а основний вміст зміщується на ширину панелі; нижче цієї точки бічна панель стає висувним меню `MobileSidenav`, яке перемикається доданою кнопкою меню в заголовку. `MobileSidenav` визначає контрольні точки через `useTheme()` (працює як із власною темою, так і зі стандартною темою MUI), закривається з `transitionDuration: 0` (негайно знімаючи модальне перехоплення фокуса та блокування прокручування `body`), коли область перегляду розширюється до `layoutQuery` або активний `prefers-reduced-motion`, і зачиняється у звичайному режимі при зміні маршруту на мобільних пристроях.
- **Збереження стану згортання** — перемикання стану згортання зберігається у сховищі налаштувань за ключем `persistKey` (і відновлюється при монтуванні). Без `persistKey` стан згортання зберігається лише в пам'яті.
- **Доступність** — рендерить `SkipLink` до `#main-content`, орієнтир `role="main"` та ARIA-мітки для заголовка й навігації.

### `DashboardContent` {#dashboardcontent}

Необов'язкова обгортка з відступами для вмісту, що рендериться всередині `<main>` панелі керування (зручна, коли ви не передаєте `slotProps.main`):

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

Щільність — це параметр у сховищі налаштувань Prism, а не властивість макета; читайте й записуйте його за допомогою `useSettingsStore`:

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

`ComponentDensity` має тип `'compact' | 'standard' | 'comfortable'`. Таблиці, списки та форми реагують на нього через токени відступів теми.

## Макети автентифікації {#auth-layouts}

Є три оболонки автентифікації. `AuthSplitLayout` і `AuthSimpleLayout` спільно використовують заголовок із посиланням на довідку (`showHelp`, `helpUrl`, `helpText`, `settingsButton`), тоді як `AuthCenteredLayout` рендерить лише необов'язковий кутовий логотип і центровану картку. Жодна з них не потребує `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Центрована в картці форма на легкому градієнті — варіант за замовчуванням для входу / реєстрації / скидання пароля / підтвердження.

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

Супутній компонент: `AuthCenteredContent` — автономна обгортка картки (`children`, `maxWidth = 420`, `sx`) для побудови власної центрованої оболонки.

### `<AuthSplitLayout>` {#authsplitlayout}

Розділений екран: брендована панель з ілюстрацією ліворуч (прихована нижче `md`), форма праворуч. Містить вбудоване посилання на довідку в заголовку.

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

Панель з ілюстрацією приховується нижче контрольної точки `md`; тоді форма займає всю ширину. Супутні компоненти `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) та `AuthSplitContent` (`children` / `maxWidth` / `sx`) дають змогу зібрати власний розділений макет.

### `<AuthSimpleLayout>` {#authsimplelayout}

Мінімальна оболонка лише із заголовком із посиланням на довідку — для сторінок помилок (404 / 500), сторінок технічного обслуговування або компактних форм автентифікації.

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

З увімкненим `compact` вміст центрується в колонці шириною `448px`; інакше він заповнює `<Container maxWidth={maxWidth}>`. Супутній компонент: `SimpleCompactContent` (`children` / `sx`) для самої компактної обгортки.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` монтує `LayoutProvider` автоматично. Використовуйте його безпосередньо лише тоді, коли будуєте власну оболонку у стилі панелі керування з примітивів і потребуєте доступу до конфігурації макета та стану навігації.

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

`LayoutConfig` містить: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`), `sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`, `topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`), `drawerOpen`, `drawerWidth` і `compactLayout`.

### Хуки {#hooks}

| Хук | Повертає |
| ---- | ------- |
| `useLayoutContext()` | Повний контекст: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Викидає виняток поза межами `LayoutProvider`. |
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

Коли жодна з готових оболонок не підходить, зберіть власну з базових примітивів. Окремого `<CoreLayout>` не існує — кореневим контейнером є `LayoutSection` (він уже рендерить `<Box component="main">` для своїх `children`), а `HeaderSection` слугує слотовим заголовком. `MainSection` також рендерить `<Box component="main">` із внутрішніми відступами, тому використовуйте його як альтернативний самостійний орієнтир `<main>` поза `LayoutSection`, а не вкладайте `<MainSection>` всередину `<LayoutSection>` (інакше утворяться вкладені орієнтири `<main>`).

```tsx
import {
  LayoutSection,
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
      <Outlet />
    </LayoutSection>
  );
}
```

### `LayoutSection` {#layoutsection}

| Властивість | Тип | Примітки |
| ---- | ---- | ----- |
| `headerSection` | `ReactNode` | Рендериться вгорі |
| `sidebarSection` | `ReactNode` | Рендерить flex-рядок «бічна панель + основна частина», якщо передано |
| `footerSection` | `ReactNode` | Рендериться внизу основної колонки |
| `children` | `ReactNode` | Основний вміст |
| `cssVars` | `Record<string, string \| number>` | Перевизначення CSS-змінних макета |
| `sx` | `SxProps<Theme>` | — |

`MainSection` приймає лише `children` + `sx` (flex-колонку `<main>` із внутрішніми відступами).

### `HeaderSection` {#headersection}

Фіксований при прокручуванні слотовий `AppBar` з ефектом розмиття та тіні під час прокручування. Використовується всередині макетів панелі керування, а також розділеного й простого макетів автентифікації; може використовуватися самостійно.

| Властивість | Тип | За замовчуванням | Примітки |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | окремі `SxProps` для слотів + `container` + `toolbar` | — | Стилізація кожного слота, контейнера або панелі інструментів |
| `disableSticky` | `boolean` | `false` | Використовувати `position="static"` |
| `disableOffset` | `boolean` | `false` | Вимкнути фоновий шар із розмиттям під час прокручування |
| `disableElevation` | `boolean` | `false` | Вимкнути тінь під час прокручування |
| `containerized` | `boolean` | `false` | Обгорнути панель інструментів у `Container` з обмеженою максимальною шириною |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Ширина контейнера, коли `containerized` увімкнено |
| `sx` | `SxProps<Theme>` | — | — |

Супутній `HeaderToolbar` (`children` / `sx`) — це чиста панель інструментів без обгортки `AppBar`.

### `UserMenu` {#usermenu}

Випадне меню облікового запису з аватаром-тригером, розроблене для області `rightArea` заголовка.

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

Кожен елемент `UserMenuItem` має вигляд `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Поєднання макетів в одному застосунку {#mixing-layouts-in-one-app}

Макети — це просто обгортки елементів маршрутів, а решту бере на себе react-router 7. Коли ви використовуєте `AuthGuard` і `GuestGuard` із `@omnitron-dev/prism/auth` (або `@omnitron-dev/prism/blocks`), передавайте свій хук `useAuth`; якщо ж ви імпортуєте прив'язані до контексту гарди з `@omnitron-dev/netron-react/auth`, `useAuth` зчитується з `<AuthProvider>` автоматично:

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

(`ConsoleShell` — це обгортка `DashboardLayout`, наведена на початку цієї сторінки; вона рендерить `<Outlet />` для зіставлених дочірніх маршрутів.)

## Дивіться також {#see-also}

- [Блоки](./blocks.md) — композитні компоненти, які часто розміщуються всередині макетів
- [Каталог компонентів](./components.md) — компоненти, що використовуються у власних макетах
- [Тема](./theme.md) — токени щільності та відступів
