---
sidebar_position: 4
id: "uk/frontend/prism/layouts"
slug: "/uk/docs/frontend/prism/layouts"
title: "Макети"
description: "DashboardLayout, три макети автентифікації та базові примітиви макета."
locale: "uk"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "81d8c74ae0a92b2c"
---

# Макети {#layouts}

Макети — це компоненти оболонки сторінки: вони відповідають за каркас інтерфейсу (бічну панель, заголовок, нижній колонтитул) і вбудовують вміст вашого маршруту (зазвичай `<Outlet />` з react-router).

Усе розташовано за **єдиним** підшляхом — `@omnitron-dev/prism/layouts`. Глибоких імпортів `/layouts/dashboard`, `/layouts/auth` або `/layouts/core` **немає** — мапа `exports` пакета оголошує лише `./layouts`, тому глибокі імпорти не розв’язуватимуться.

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
| `DashboardLayout` | Повна оболонка застосунку — бічна навігація / верхня навігація / комбінований режим + заголовок + вміст |
| `DashboardContent` | Обгортка вмісту з відступами для використання всередині `<main>` панелі керування |
| `PanelLayout` / `SidebarToggle` | Вкладена навігація з незалежним станом згортання та спільним крайовим елементом керування |
| `Sidenav` / `MobileSidenav` | Десктопна / мобільна бічна панель (рендериться через `DashboardLayout`) |
| `AuthCenteredLayout` | Оболонка автентифікації з карткою по центру (вхід / реєстрація / скидання пароля) |
| `AuthSplitLayout` | Двоколонкова оболонка автентифікації (ілюстрація + форма) |
| `AuthSimpleLayout` | Мінімальна оболонка для автентифікації, помилок або технічного обслуговування |
| `LayoutProvider` | Провайдер контексту, що зберігає конфігурацію макета та стан навігації |
| `LayoutSection` / `MainSection` | Структурні примітиви для власних оболонок |
| `HeaderSection` / `HeaderToolbar` | Фіксований заголовок на основі слотів |
| `UserMenu` | Випадне меню облікового запису з аватаром-тригером для `rightArea` заголовка |
| `LayoutGlobalStyles` | Допоміжний компонент для глобальних CSS-змінних макета (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` — це внутрішній компонент, який рендериться через `DashboardLayout` для режимів `'topnav'` та `'combo'` і не експортується з `@omnitron-dev/prism/layouts`.)

Єдиного компонента `<AuthLayout>` **немає** (існує лише _тип_ `AuthLayoutProps` / `AuthLayoutVariant`), як **немає** і `<CoreLayout>` — мінімальна оболонка складається з `LayoutSection` + `HeaderSection`, або ви можете використати `AuthSimpleLayout`.

## Вторинна навігація за допомогою `<PanelLayout>` {#secondary-navigation-with-panellayout}

Використовуйте один `DashboardLayout` на рівні застосунку та розміщуйте всередині нього `PanelLayout` для змісту корпусу, навігації по документах, індексів графів або інструментів адміністрування. Кожна панель може згортатися незалежно. Основний редактор залишається змонтованим, коли панель згортається або відкривається її мобільна висувна панель. Рендерте панель як функцію, щоб забезпечити компактну навігацію зі збереженням того самого компонента та його стану. Звичайний React-вузол у згорнутому стані залишається змонтованим, але прихованим. Мобільні висувні панелі зберігають свій вміст між відкриттями.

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

`PanelLayout` не потребує маршрутизатора. `navigationKey` закриває мобільну висувну панель після зміни вибору в основному застосунку; застосунки з маршрутизацією можуть передавати `useLocation().key`. Це не скидає налаштування для десктопу. Використовуйте різні значення `persistKey` для бічної панелі застосунку та кожного типу вкладеної панелі.

| Пропс | Тип | За замовчуванням | Примітки |
| ---- | ---- | ------- | ----- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (обов'язковий) | Вміст вторинної навігації |
| `title` | `string` | — (обов'язковий) | Заголовок панелі та мобільної висувної панелі |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (обов'язковий) | Доступні підписи для елементів керування |
| `children` | `ReactNode` | — (обов'язковий) | Вміст основної робочої області |
| `defaultCollapsed` | `boolean` | `false` | Початковий стан згортання на десктопі |
| `persistKey` | `string` | — | Необов'язковий ключ збереження у сховищі налаштувань |
| `navigationKey` | `string \| number` | — | Закриває мобільну висувну панель при зміні значення |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Ширина розгорнутої та компактної панелі (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Перевизначення висоти для вбудованих поверхонь, наприклад графа |
| `layoutQuery` | `Breakpoint` | `'md'` | Контрольна точка десктопу для перемикання між постійною панеллю та мобільною висувною панеллю |
| `offset` | `number` | `88` | Верхній фіксований відступ (px) |
| `sx` | `SxProps<Theme>` | — | Стилі для зовнішнього контейнера |

`DocSidebar` підтримує режим `compact`, повні підказки та підписи доступності, ідентифікацію активного призначення та необов'язкові значення `shortLabel` для елементів. Приховуйте допоміжні елементи керування пошуком замість їхнього демонтування, коли важливо зберегти введений стан. Панель керування та вкладені панелі спільно використовують `SidebarToggle` (`collapsed`, `labels: { expand, collapse }`) і тематичний `Scrollbar`; стилізація смуг прокручування також застосовується до вкладених областей переповнення через базовий CSS-шар Prism. Для точного вказівника повзунки з'являються при наведенні або фокусі з клавіатури всередині області без зміни розмітки. Сенсорне введення залишає видимими нативні елементи керування; режим примусових кольорів зберігає нативні кольори та розміри.

Він використовує нативні елементи керування MUI та спільне сховище налаштувань Prism, включно з резервним механізмом на випадок збою сховища. Тіло панелі може повторно монтуватися при перетині мобільної контрольної точки; підіймайте довготривалі чернетки та стан пошуку до компонента-власника.

`DashboardLayout.labels` локалізує відкриття/закриття навігації, згортання/розгортання, основний орієнтир сторінки та посилання пропуску навігації. `slotProps.main.id` і `className` інтегруються з керуванням фокусом і фрагментною навігацією застосунку. Його мобільна висувна панель закривається при фактичному переході маршрутизатора; згорнуті пункти призначення зберігають доступні назви та значення `aria-current`. Публічний вебсайт і робочий простір мають рендерити окремі оболонки, а не розміщувати весь застосунок усередині обмеженого маркетингового контейнера.

## `<DashboardLayout>` {#dashboardlayout}

Оболонка консолі адміністратора / оператора. Вона обгортає дочірні елементи в
[`LayoutProvider`](#layoutprovider) і рендерить заголовок разом із
бічною навігацією, верхньою навігацією або обома — відповідно до `initialConfig.navigationMenuType`
(типово `'sidenav'`).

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

Для терміналів, редакторів та інфраструктурних консолей встановіть `contentMode="workspace"`. Оболонка використовує `100dvh`, утримує заголовок і нижній колонтитул у межах доступної висоти та задає основній області `minHeight: 0` і приховане переповнення. Дочірні елементи мають використовувати flex-розміщення з `minHeight: 0` та `minWidth: 0`; прокручування розміщуйте на тій панелі, яка за нього відповідає. Щоб прокручувати звичайні сторінки всередині тієї самої оболонки, використовуйте `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Типовий режим `document` зберігає звичайне прокручування сторінки для інших застосунків.

### Властивості {#props}

| Властивість | Тип | Типове значення | Примітки |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Вміст сторінки (ваш `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Потік документа або оболонка, обмежена областю перегляду, панелі якої самі керують прокручуванням |
| `navData` | `LayoutNavData` | — | Дерево навігації — `LayoutNavSection[]` (див. нижче) |
| `headerSlots` | `HeaderSlots` | — | Вміст заголовка за слотами (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Логотип, що відображається в настільній бічній навігації та в заголовку мобільної висувної панелі (передайте `headerSlots.leftArea`, щоб показати логотип у верхній панелі заголовка) |
| `compactLogo` | `ReactNode` | — | Компактний логотип для згорнутої / мініатюрної панелі навігації |
| `labels` | `Partial<DashboardLabels>` | — | Локалізовані мітки доступності для елементів керування навігацією оболонки |
| `footer` | `ReactNode` | — | Відображається внизу основної колонки |
| `sidenavFooter` | `ReactNode` | — | Вміст нижнього колонтитула, закріплений усередині бічної навігації |
| `layoutQuery` | `Breakpoint` | `'lg'` | Контрольна точка, на якій або вище за яку відображається настільна бічна навігація, а мобільна висувна панель і кнопка меню приховуються |
| `initialConfig` | `Partial<LayoutConfig>` | — | Початкова конфігурація макета (тип навігації, варіант бічної навігації, колір навігації, …) |
| `persistKey` | `string` | — | Якщо задано, стан згортання бічної навігації зберігається в `localStorage` під цим ключем. Використовуйте унікальний ключ для кожного макета (наприклад, `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` передається в `HeaderSection`; `main` приймає `{ id, className, sx, disablePadding, maxWidth }` |

Властивостей `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles` **немає**. Заголовок формується через
`headerSlots`, логотип передається через `logo`, а навігація використовує `navData`.
Попередньо фільтруйте `navData` за видимістю для ролей і дозволів перед передачею в
`DashboardLayout` (типові елементи `Sidenav` / `Topnav` не перевіряють
`allowedRoles` або `allowedPermissions` автоматично; див.
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="Кнопка мобільного меню додається автоматично"}
Коли бічна навігація активна, `DashboardLayout` вставляє кнопку-гамбургер
`<IconButton>` у слот `leftArea` заголовка на екранах нижче `layoutQuery` (вона
перемикає мобільну висувну панель). Вам не потрібно додавати її самостійно —
усе, що ви передасте в `headerSlots.leftArea`, рендериться **після** неї.
:::

### `LayoutNavData` {#layoutnavdata}

Навігація являє собою список **секцій**, кожна з яких має необов'язковий підзаголовок
і список елементів:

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

Бічна та верхня навігації підсвічують секцію для поточного шляху (`pathname`). Починаючи з Prism 0.4.15, внутрішнє посилання може містити фільтр або фрагмент і все одно позначати свою секцію як активну. Наприклад, посилання на `/projects/reports/apps?stack=dev` залишається підсвіченим на `/projects/reports/apps/dev/api`.

- **Точний збіг** порівнює сегменти шляху після видалення рядка запиту, фрагмента та кінцевого слеша.
- **`deepMatch`** типово також зіставляє дочірні шляхи. Використовуйте `deepMatch: false` на сторінці огляду робочого простору, щоб під час переходу до дочірнього розділу підсвічування переміщувалося туди.
- **`selectionPrefix`** додає буквальний префікс для альтернативного URL. Пункт `/communities` може використовувати `selectionPrefix: '/c/'`, щоб залишатися активним на `/c/opensource`. Кінцевий слеш відрізняє цей префікс від `/calendar`.
- **`current`** (`'page' | 'location' | false`) дає змогу вибору, визначеному маршрутизатором, перевизначати вбудоване зіставлення шляхів (і встановлювати `aria-current`) узгоджено в `Sidenav`, `MobileSidenav` та `Topnav`.
- **`LayoutNavSection.collapsible: true`** згортає неактивні секції з кількома пунктами, які оголошують `subheader` у `Sidenav` та `MobileSidenav` (використовуючи спільний стан відкриття в `LayoutContext`); активна секція, секції з одним пунктом та компактна панель лише з піктограмами залишаються розгорнутими.

`children`, `allowedRoles`, `allowedPermissions`, `badge` та `external` — це
поля метаданих на рівні типів у `LayoutNavItem` у версії `v0.4.46`: вбудовані
рендерери елементів `Sidenav`, `MobileSidenav` і `Topnav` рендерять плаский список елементів і
**не** розгортають `children`, не перевіряють `allowedRoles`/`allowedPermissions` і не
рендерять атрибути `badge`/`external` автоматично. Попередньо фільтруйте `navData` за
ролями/дозволами користувача перед передачею в `DashboardLayout` або створіть
власний `Sidenav` із `renderNavItem` і `useNavActive(pathname).isNestedActive`,
коли вам потрібні вкладені розгортувані групи.

### Поведінка {#behaviour}

- **Тип навігації** — `initialConfig.navigationMenuType` обирає
  `'sidenav'` (типово), `'topnav'` або `'combo'` (обидва). Sidenav і
  combo рендерять `Sidenav` + `MobileSidenav`; topnav і combo рендерять
  панель `Topnav`.
- **Варіанти бічної навігації** — `initialConfig.sidenavVariant` приймає значення `'default'`,
  `'mini'` або `'stacked'`; ширина береться з `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). У `v0.4.46` `'stacked'` змінює лише ширину висувної панелі
  (він не рендерить двоколонкову додаткову панель).
- **Адаптивність** — на контрольній точці `layoutQuery` і вище відображається настільна панель `Sidenav`,
  а основний вміст зміщується на ширину висувної панелі; нижче цієї точки бічна
  панель стає висувною панеллю `MobileSidenav`, яка перемикається доданою кнопкою меню
  в заголовку. `MobileSidenav` визначає контрольні точки через
  `useTheme()` (працює як із користувацькою темою, так і з типовою темою MUI),
  закривається з `transitionDuration: 0` (негайно звільняючи
  модальне захоплення фокуса та блокування прокручування `body`), коли область перегляду розширюється до
  `layoutQuery` або активний режим `prefers-reduced-motion`, і закривається звичайним чином
  при зміні маршруту на мобільних пристроях.
- **Збереження стану згортання** — перемикання згортання зберігається у сховищі
  налаштувань під ключем `persistKey` (і відновлюється під час монтування). Без
  `persistKey` стан згортання зберігається лише в пам'яті.
- **Доступність** — рендерить `SkipLink` до `#main-content`, орієнтир
  `role="main"` та мітки ARIA для заголовка / навігації.

### `DashboardContent` {#dashboardcontent}

Необов'язкова обгортка з внутрішніми відступами для вмісту, що рендериться всередині `<main>`
панелі керування (зручно, коли ви не передаєте `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Властивість | Тип | Типове значення |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Щільність макета {#layout-density}

Щільність — це параметр у сховищі налаштувань Prism, а не властивість макета;
читайте та змінюйте його через `useSettingsStore`:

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

`ComponentDensity` — це `'compact' | 'standard' | 'comfortable'`. Таблиці,
списки та форми реагують на нього через токени відступів теми.

## Макети автентифікації {#auth-layouts}

Є три оболонки автентифікації. `AuthSplitLayout` і `AuthSimpleLayout` мають спільний
заголовок із посиланням на довідку (`showHelp`, `helpUrl`, `helpText`, `settingsButton`), тоді як
`AuthCenteredLayout` рендерить лише необов'язковий кутовий логотип і центровану картку.
Жодна з них не потребує `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Форма в центрованій картці на легкому градієнті — типовий варіант для входу /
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

| Властивість | Тип | Типове значення |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Компаньйон: `AuthCenteredContent` — окрема обгортка картки
(`children`, `maxWidth = 420`, `sx`) для побудови власної центрованої оболонки.

### `<AuthSplitLayout>` {#authsplitlayout}

Розділений екран: панель із брендованою ілюстрацією ліворуч (прихована нижче `md`),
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

| Властивість | Тип | Типове значення |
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
займає всю ширину. Компаньйони `AuthSplitIllustration`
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

| Властивість | Тип | Типове значення |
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

За увімкненого `compact` вміст центрується в колонці шириною `448px`; інакше він
заповнює `<Container maxWidth={maxWidth}>`. Компаньйон:
`SimpleCompactContent` (`children` / `sx`) для самої компактної обгортки.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` монтує `LayoutProvider` за вас. Використовуйте його безпосередньо
лише тоді, коли будуєте власну оболонку в стилі панелі керування з примітивів
і потребуєте доступу до конфігурації макета + стану навігації.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Властивість | Тип | Типове значення |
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

Коли жодна з готових оболонок не підходить, зберіть власну з базових
примітивів. Окремого `<CoreLayout>` немає — `LayoutSection` є кореневим
контейнером, `HeaderSection` — слотовим заголовком, а `MainSection` —
елементом `<main>` із внутрішніми відступами.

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
| `sidebarSection` | `ReactNode` | За наявності відображає flex-рядок із бічною панеллю та основною областю |
| `footerSection` | `ReactNode` | Відображається внизу основної колонки |
| `children` | `ReactNode` | Основний вміст |
| `cssVars` | `Record<string, string \| number>` | Перевизначення CSS-змінних макета |
| `sx` | `SxProps<Theme>` | — |

`MainSection` приймає лише `children` + `sx` (flex-колонку `<main>` із внутрішніми відступами).

### `HeaderSection` {#headersection}

Фіксований `AppBar` на основі слотів з ефектом розмиття та тіні під час прокручування.
Використовується всередині макетів панелі керування та розділеного/простого макетів автентифікації;
може використовуватися окремо.

| Властивість | Тип | За замовчуванням | Примітки |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` для кожного слота + `container` + `toolbar` | — | Стилізація кожного слота, контейнера або панелі інструментів |
| `disableSticky` | `boolean` | `false` | Використати `position="static"` |
| `disableOffset` | `boolean` | `false` | Вимкнути фоновий шар із розмиттям під час прокручування |
| `disableElevation` | `boolean` | `false` | Вимкнути тінь під час прокручування |
| `containerized` | `boolean` | `false` | Обгорнути панель інструментів у `Container` з максимальною шириною |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Ширина контейнера, коли `containerized` увімкнено |
| `sx` | `SxProps<Theme>` | — | — |

Супутній компонент `HeaderToolbar` (`children` / `sx`) — це чиста панель інструментів
без обгортки `AppBar`.

### `UserMenu` {#usermenu}

Випадне меню облікового запису з аватаром-тригером, створене для `rightArea` заголовка.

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

Макети — це просто обгортки для елементів маршрутів, а react-router 7 робить усе інше.
Коли ви використовуєте `AuthGuard` і `GuestGuard` з `@omnitron-dev/prism/auth` (або
`@omnitron-dev/prism/blocks`), передайте ваш хук `useAuth`; якщо ж ви імпортуєте
прив'язані до контексту захисники з `@omnitron-dev/netron-react/auth`, `useAuth`
зчитується з `<AuthProvider>` автоматично:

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

(`ConsoleShell` — це обгортка `DashboardLayout`, показана на початку цієї
сторінки; вона відображає `<Outlet />` для відповідних дочірніх маршрутів.)

## Дивіться також {#see-also}

- [Блоки](./blocks.md) — складені компоненти, які часто розміщуються всередині макетів
- [Каталог компонентів](./components.md) — компоненти, що використовуються у власних макетах
- [Тема](./theme.md) — токени щільності та відступів
