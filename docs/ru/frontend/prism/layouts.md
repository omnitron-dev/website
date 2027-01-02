---
sidebar_position: 4
id: "ru/frontend/prism/layouts"
slug: "/ru/docs/frontend/prism/layouts"
title: "Макеты"
description: "DashboardLayout, три макета авторизации и базовые примитивы разметки."
locale: "ru"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "e63409b3ca8418f1"
---

# Макеты {#layouts}

Макеты — это компоненты-оболочки страниц: они управляют общим интерфейсом
(боковой панелью, шапкой, подвалом) и встраивают контент ваших маршрутов (обычно
`<Outlet />` из react-router).

Всё располагается в **едином** подпути `@omnitron-dev/prism/layouts`.
Глубоких импортов `/layouts/dashboard`, `/layouts/auth` или `/layouts/core`
**не существует** — карта `exports` пакета объявляет только `./layouts`, поэтому
глубокие импорты не разрешатся.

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

| Экспорт | Назначение |
| ------- | ---------- |
| `DashboardLayout` | Полная оболочка приложения — боковая / верхняя / комбинированная навигация + шапка + контент |
| `DashboardContent` | Обёртка контента с внутренними отступами для использования внутри `<main>` панели управления |
| `PanelLayout` / `SidebarToggle` | Вложенная навигация с независимым состоянием сворачивания и общим элементом управления на границе |
| `Sidenav` / `MobileSidenav` | Десктопная / мобильная боковая панель (отрисовывается компонентом `DashboardLayout`) |
| `AuthCenteredLayout` | Оболочка авторизации с центрированной карточкой (вход / регистрация / сброс пароля) |
| `AuthSplitLayout` | Двухэкранная оболочка авторизации (иллюстрация + форма) |
| `AuthSimpleLayout` | Минималистичная оболочка для авторизации, ошибок и технического обслуживания |
| `LayoutProvider` | Провайдер контекста, хранящий конфигурацию макета и состояние навигации |
| `LayoutSection` / `MainSection` | Структурные примитивы для пользовательских оболочек |
| `HeaderSection` / `HeaderToolbar` | Фиксированная шапка на основе слотов |
| `UserMenu` | Выпадающее меню учётной записи с аватаром-триггером для `rightArea` в шапке |
| `LayoutGlobalStyles` | Вспомогательный компонент для глобальных CSS-переменных макета (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` — это внутренний компонент, который `DashboardLayout` отрисовывает для
режимов `'topnav'` и `'combo'`; он не экспортируется из
`@omnitron-dev/prism/layouts`.)

Единого компонента `<AuthLayout>` **не существует** (есть только _типы_
`AuthLayoutProps` / `AuthLayoutVariant`), равно как **нет** и `<CoreLayout>` —
минимальная оболочка собирается из `LayoutSection` + `HeaderSection`, либо вы
используете `AuthSimpleLayout`.

## Вторичная навигация с `<PanelLayout>` {#secondary-navigation-with-panellayout}

Используйте один компонент `DashboardLayout` на всё приложение и размещайте
`PanelLayout` внутри него для оглавлений корпуса, навигации по документам,
индексов графа или инструментов администрирования. Каждая панель может
сворачиваться независимо. Основной редактор остаётся смонтированным, когда
панель сворачивается или открывается её мобильная выдвижная панель. Передайте
панель в виде функции, чтобы обеспечить компактную навигацию с сохранением того
же компонента и его состояния. Обычный React-узел остаётся смонтированным, но
скрытым в свёрнутом состоянии. Мобильные выдвижные панели сохраняют своё
содержимое между открытиями.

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

`PanelLayout` не требует наличия маршрутизатора. Параметр `navigationKey`
закрывает мобильную выдвижную панель после того, как хост изменяет выбор;
приложения с маршрутизацией могут передавать `useLocation().key`. Это не
сбрасывает настройку для десктопа. Используйте разные значения `persistKey` для
боковой панели приложения и для каждого типа вложенной панели.

| Свойство | Тип | По умолчанию | Примечания |
| -------- | --- | ------------ | ---------- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (обязательно) | Содержимое вторичной навигации |
| `title` | `string` | — (обязательно) | Заголовок панели и мобильной выдвижной панели |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (обязательно) | Доступные подписи элементов управления |
| `children` | `ReactNode` | — (обязательно) | Содержимое основной рабочей области |
| `defaultCollapsed` | `boolean` | `false` | Начальное свёрнутое состояние на десктопе |
| `persistKey` | `string` | — | Необязательный ключ сохранения в хранилище настроек |
| `navigationKey` | `string` | — | Закрывает мобильную выдвижную панель при изменении |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Ширина в развёрнутом и компактном виде (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Переопределение для встроенных поверхностей, например графа |
| `layoutQuery` | `Breakpoint` | `'md'` | Контрольная точка десктопа для переключения между постоянной полосой и мобильной выдвижной панелью |
| `offset` | `number` | `88` | Верхний отступ при фиксации (px) |
| `sx` | `SxProps<Theme>` | — | Стили для внешнего контейнера |

`DocSidebar` поддерживает режим `compact`, полные всплывающие подсказки и подписи
доступности, идентификацию активного назначения и необязательные значения
`shortLabel` для элементов. Скрывайте вспомогательные элементы поиска вместо их
размонтирования, если важно сохранить состояние ввода. Панель управления и
вложенные панели совместно используют `SidebarToggle` (`collapsed`,
`labels: { expand, collapse }`) и стилизованный `Scrollbar`; оформление полос
прокрутки также применяется к вложенным областям с переполнением через базовые
CSS-стили Prism. На устройствах с точным указателем ползунки прокрутки
появляются при наведении или фокусе с клавиатуры внутри области без изменения
раскладки. Сенсорный ввод сохраняет видимыми нативные элементы управления; режим
принудительных цветов сохраняет системные цвета и размеры.

В ней используются нативные элементы управления MUI и общее хранилище настроек
Prism, включая его резервный механизм на случай сбоя хранилища. Содержимое
панели может перемонтироваться при пересечении мобильной контрольной точки;
выносите долговременные черновики и состояние поиска во владеющую функцией
область.

`DashboardLayout.labels` локализует открытие и закрытие навигации, сворачивание и
разворачивание, основной ориентир и ссылку пропуска навигации.
`slotProps.main.id` и `className` интегрируются с управлением фокусом приложения
и навигацией по фрагментам. Мобильная выдвижная панель закрывается при
фактическом переходе маршрутизатора; свёрнутые пункты назначения сохраняют
доступные имена и значения `aria-current`. Публичный веб-сайт и рабочее
пространство должны отрисовывать отдельные оболочки, а не помещать всё
приложение внутрь ограниченного маркетингового контейнера.

## `<DashboardLayout>` {#dashboardlayout}

Оболочка панели администратора / оператора. Она оборачивает дочерние элементы в
[`LayoutProvider`](#layoutprovider) и отрисовывает шапку вместе с
боковой навигацией (`sidenav`), верхней навигацией (`topnav`) или обеими сразу — в зависимости от `initialConfig.navigationMenuType`
(по умолчанию `'sidenav'`).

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

### Ограниченные рабочие области {#bounded-workspaces}

Для терминалов, редакторов и консолей инфраструктуры задайте `contentMode="workspace"`. Оболочка использует высоту `100dvh`, удерживает шапку и нижний колонтитул в пределах доступной высоты и задаёт основной области `minHeight: 0` и скрытое переполнение (`overflow: hidden`). Дочерние элементы должны использовать flex-размеры с `minHeight: 0` и `minWidth: 0`; размещайте прокрутку на той панели, которой она принадлежит. Для прокрутки обычных страниц внутри той же оболочки используйте `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Режим `document` по умолчанию сохраняет обычную прокрутку страницы для остальных приложений.

### Свойства {#props}

| Свойство | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Содержимое страницы (ваш `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Поток документа или ограниченная областью просмотра оболочка, панели которой сами управляют прокруткой |
| `navData` | `LayoutNavData` | — | Дерево навигации — `LayoutNavSection[]` (см. ниже) |
| `headerSlots` | `HeaderSlots` | — | Содержимое шапки по слотам (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Логотип, отображаемый в боковой панели на десктопе и внутри шапки мобильной выдвижной панели (передайте `headerSlots.leftArea`, чтобы отобразить логотип в верхней полосе шапки) |
| `compactLogo` | `ReactNode` | — | Компактный логотип, отображаемый в свёрнутых / мини-панелях навигации |
| `labels` | `Partial<DashboardLabels>` | — | Локализованные доступные метки для элементов управления навигацией оболочки |
| `footer` | `ReactNode` | — | Отрисовывается в нижней части основной колонки |
| `sidenavFooter` | `ReactNode` | — | Содержимое нижнего колонтитула, закреплённое внутри боковой панели |
| `layoutQuery` | `Breakpoint` | `'lg'` | Контрольная точка, начиная с которой отображается десктопная боковая панель и скрывается мобильная выдвижная панель / кнопка меню |
| `initialConfig` | `Partial<LayoutConfig>` | — | Начальная конфигурация макета (тип навигации, вариант боковой панели, цвет навигации, …) |
| `persistKey` | `string` | — | Когда задано, свёрнутое состояние боковой панели сохраняется в `localStorage` под этим ключом. Используйте уникальный ключ для каждого макета (например, `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` передаётся в `HeaderSection`; `main` принимает `{ id, className, sx, disablePadding, maxWidth }` |

Свойств `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles` **нет**. Шапка собирается через
`headerSlots`, логотип передаётся через `logo`, а навигация использует `navData`.
Предварительно отфильтруйте `navData` по ролям и разрешениям перед передачей в
`DashboardLayout` (элементы `Sidenav` / `Topnav` по умолчанию не вычисляют
`allowedRoles` и `allowedPermissions` автоматически; см.
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="Кнопка мобильного меню добавляется автоматически"}
Когда активна боковая навигация, `DashboardLayout` автоматически добавляет кнопку-гамбургер
`<IconButton>` в `leftArea` шапки ниже `layoutQuery` (она
переключает мобильную выдвижную панель). Вам не нужно добавлять её самостоятельно —
всё, что вы передадите в `headerSlots.leftArea`, отрисуется **после** неё.
:::

### `LayoutNavData` {#layoutnavdata}

Навигация представляет собой список **разделов**, каждый с необязательным подзаголовком
и списком элементов:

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

Боковая и верхняя навигация подсвечивают раздел для текущего пути (`pathname`). Начиная с Prism 0.4.15, внутренняя ссылка может содержать фильтр или фрагмент и при этом продолжать помечать свой раздел как активный. Например, ссылка `/projects/reports/apps?stack=dev` остаётся подсвеченной на `/projects/reports/apps/dev/api`.

- **Точное совпадение** сравнивает сегменты пути после удаления строки запроса, фрагмента и завершающего слеша.
- **`deepMatch`** по умолчанию также сопоставляет дочерние пути. Используйте `deepMatch: false` для обзорной страницы рабочей области, чтобы при открытии дочернего раздела подсветка переходила туда.
- **`selectionPrefix`** добавляет буквальный префикс для альтернативного URL. Пункт с адресом `/communities` может использовать `selectionPrefix: '/c/'`, чтобы оставаться активным на `/c/opensource`. Завершающий слеш отличает этот префикс от `/calendar`.
- **`current`** (`'page' | 'location' | false`) позволяет выбранному маршрутизатором состоянию переопределять встроенное сопоставление путей (и задавать `aria-current`) согласованно в `Sidenav`, `MobileSidenav` и `Topnav`.
- **`LayoutNavSection.collapsible: true`** сворачивает неактивные многоэлементные разделы, объявившие `subheader` в `Sidenav` и `MobileSidenav` (разделяя состояние открытия в `LayoutContext`); активный раздел, одноэлементные разделы и компактная панель с одними иконками остаются развёрнутыми.

`children`, `allowedRoles`, `allowedPermissions`, `badge` и `external` — это
поля метаданных на уровне типов в `LayoutNavItem` в `v0.4.51`: встроенные
рендереры элементов `Sidenav`, `MobileSidenav` и `Topnav` отрисовывают плоские списки элементов и
**не** разворачивают `children`, не вычисляют `allowedRoles`/`allowedPermissions` и не
отрисовывают атрибуты `badge`/`external` автоматически. Предварительно фильтруйте `navData` по
ролям и разрешениям пользователя перед передачей в `DashboardLayout` либо создайте
собственный `Sidenav` с `renderNavItem` и `useNavActive(pathname).isNestedActive`,
если вам нужны вложенные раскрывающиеся группы.

### Поведение {#behaviour}

- **Тип навигации** — `initialConfig.navigationMenuType` выбирает
  `'sidenav'` (по умолчанию), `'topnav'` или `'combo'` (оба варианта). Режимы `sidenav` и
  `combo` отрисовывают `Sidenav` + `MobileSidenav`; `topnav` и `combo` отрисовывают
  панель `Topnav`.
- **Варианты боковой панели** — `initialConfig.sidenavVariant` принимает значения `'default'`,
  `'mini'` или `'stacked'`; ширина берётся из `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). В `v0.4.51` значение `'stacked'` меняет только ширину выдвижной панели
  (двухколоночная вспомогательная панель при этом не отрисовывается).
- **Адаптивность** — на контрольной точке `layoutQuery` и выше отображается десктопная панель `Sidenav`,
  а основное содержимое смещается на ширину панели; ниже этой точки боковая
  панель превращается в выдвижную панель `MobileSidenav`, переключаемую добавленной в шапку
  кнопкой меню. `MobileSidenav` определяет контрольные точки через
  `useTheme()` (работая как с пользовательской темой, так и со стандартной темой MUI),
  закрывается с `transitionDuration: 0` (немедленно освобождая
  ловушку модального фокуса и блокировку прокрутки `body`), когда область просмотра расширяется до
  `layoutQuery` или активен параметр `prefers-reduced-motion`, и обычно закрывается
  при смене маршрута на мобильных устройствах.
- **Сохранение состояния сворачивания** — переключение свёрнутого состояния сохраняется в хранилище настроек
  под ключом `persistKey` (и восстанавливается при монтировании). Без
  `persistKey` состояние сворачивания хранится только в памяти.
- **Доступность** — отрисовывает `SkipLink` на `#main-content`,
  ориентир `role="main"` и ARIA-метки для шапки и навигации.

### `DashboardContent` {#dashboardcontent}

Необязательная обёртка с внутренними отступами для содержимого внутри `<main>` панели управления
(удобно, когда вы не передаёте `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Свойство | Тип | По умолчанию |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Плотность макета {#layout-density}

Плотность — это настройка в хранилище настроек Prism, а не свойство макета —
читайте и изменяйте её с помощью `useSettingsStore`:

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

`ComponentDensity` принимает значения `'compact' | 'standard' | 'comfortable'`. Таблицы,
списки и формы реагируют на неё через токены отступов темы.

## Макеты аутентификации {#auth-layouts}

Предусмотрены три оболочки для аутентификации. `AuthSplitLayout` и `AuthSimpleLayout` используют общую
шапку со ссылкой на справку (`showHelp`, `helpUrl`, `helpText`, `settingsButton`), тогда как
`AuthCenteredLayout` отрисовывает только необязательный логотип в углу и центрированную карточку.
Ни одна из них не требует `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Форма в центрированной карточке на мягком градиенте — вариант по умолчанию для входа,
регистрации, сброса пароля и подтверждения.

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

| Свойство | Тип | По умолчанию |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Сопутствующий компонент: `AuthCenteredContent` — самостоятельная обёртка карточки
(`children`, `maxWidth = 420`, `sx`) для сборки собственной центрированной оболочки.

### `<AuthSplitLayout>` {#authsplitlayout}

Разделённый экран: брендированная панель с иллюстрацией слева (скрывается ниже `md`),
форма справа. Включает встроенную ссылку на справку в шапке.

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

| Свойство | Тип | По умолчанию |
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

Панель с иллюстрацией скрывается ниже контрольной точки `md`; форма
при этом занимает всю ширину. Сопутствующие компоненты `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) и `AuthSplitContent`
(`children` / `maxWidth` / `sx`) позволяют собрать собственный разделённый макет.

### `<AuthSimpleLayout>` {#authsimplelayout}

Минималистичная оболочка только с шапкой и ссылкой на справку — для страниц ошибок (404 /
500), страниц технического обслуживания или компактных форм аутентификации.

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

| Свойство | Тип | По умолчанию |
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

При `compact` содержимое центрируется в колонке шириной `448px`; в противном случае оно
заполняет `<Container maxWidth={maxWidth}>`. Сопутствующий компонент:
`SimpleCompactContent` (`children` / `sx`) для использования только компактной обёртки.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` монтирует `LayoutProvider` автоматически. Используйте его напрямую
только в том случае, если вы собираете собственную оболочку в стиле панели управления из примитивов
и вам нужен доступ к конфигурации макета и состоянию навигации.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Свойство | Тип | По умолчанию |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` хранит: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth` и `compactLayout`.

### Хуки {#hooks}

| Хук | Возвращает |
| ---- | ------- |
| `useLayoutContext()` | Полный контекст: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Выбрасывает ошибку вне `LayoutProvider`. |
| `useLayoutConfig()` | Только текущую `LayoutConfig`. |
| `useSidenavVisible()` | `true` для `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` для `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` для заданного `pathname` (передайте `useLocation().pathname` из вашего маршрутизатора). |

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

## Базовые примитивы (пользовательские оболочки) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="ru" />

Если ни одна из готовых оболочек не подходит, соберите собственную из базовых
примитивов. Компонента `<CoreLayout>` не существует — корневым контейнером
является `LayoutSection` (он уже рендерит `<Box component="main">` для своего `children`),
а `HeaderSection` представляет собой заголовок со слотами. `MainSection` также рендерит
`<Box component="main">` с отступами, поэтому используйте его как альтернативную самостоятельную
область `<main>` вне `LayoutSection`, а не вкладывайте `<MainSection>` внутрь
`<LayoutSection>` (это создало бы вложенные ориентиры `<main>`).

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

| Свойство | Тип | Примечания |
| -------- | --- | ---------- |
| `headerSection` | `ReactNode` | Рендерится вверху |
| `sidebarSection` | `ReactNode` | При наличии рендерит flex-строку с боковой панелью и основным содержимым |
| `footerSection` | `ReactNode` | Рендерится внизу основной колонки |
| `children` | `ReactNode` | Основное содержимое |
| `cssVars` | `Record<string, string \| number>` | Переопределение CSS-переменных макета |
| `sx` | `SxProps<Theme>` | — |

`MainSection` принимает только `children` + `sx` (flex-колонку `<main>` с отступами).

### `HeaderSection` {#headersection}

Фиксированный (`sticky`) компонент `AppBar` на основе слотов с эффектом размытия и тени при прокрутке. Используется
внутри макетов панели управления и разделённой/простой аутентификации; может применяться
самостоятельно.

| Свойство | Тип | По умолчанию | Примечания |
| -------- | --- | ------------ | ---------- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` для каждого слота + `container` + `toolbar` | — | Стилизация каждого слота, контейнера или панели инструментов |
| `disableSticky` | `boolean` | `false` | Использовать `position="static"` |
| `disableOffset` | `boolean` | `false` | Отключить фоновый слой с размытием при прокрутке |
| `disableElevation` | `boolean` | `false` | Отключить тень при прокрутке |
| `containerized` | `boolean` | `false` | Обернуть панель инструментов в `Container` с максимальной шириной |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Ширина контейнера при включённом `containerized` |
| `sx` | `SxProps<Theme>` | — | — |

Сопутствующий компонент `HeaderToolbar` (`children` / `sx`) — это чистая панель инструментов
без обёртки `AppBar`.

### `UserMenu` {#usermenu}

Выпадающее меню учётной записи с аватаром в качестве триггера, разработанное для слота `rightArea` в заголовке.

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

| Свойство | Тип | По умолчанию |
| -------- | --- | ------------ |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (обязательно) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Каждый элемент `UserMenuItem` имеет структуру `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Комбинирование макетов в одном приложении {#mixing-layouts-in-one-app}

Макеты — это просто обёртки для элементов маршрутов, а всё остальное берёт на себя react-router 7.
При использовании `AuthGuard` и `GuestGuard` из `@omnitron-dev/prism/auth` (или
`@omnitron-dev/prism/blocks`) передавайте свой хук `useAuth`; если же вы импортируете
защитники, привязанные к контексту, из `@omnitron-dev/netron-react/auth`, то `useAuth`
считывается из `<AuthProvider>` автоматически:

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

(`ConsoleShell` — это обёртка над `DashboardLayout`, показанная в начале
этой страницы; она рендерит `<Outlet />` для совпавших дочерних маршрутов.)

## Смотрите также {#see-also}

- [Блоки](./blocks.md) — составные компоненты, которые часто размещаются внутри макетов
- [Каталог компонентов](./components.md) — компоненты, используемые в пользовательских макетах
- [Тема](./theme.md) — токены плотности и отступов
