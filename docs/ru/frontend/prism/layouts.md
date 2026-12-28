---
sidebar_position: 4
id: "ru/frontend/prism/layouts"
slug: "/ru/docs/frontend/prism/layouts"
title: "Макеты"
description: "DashboardLayout, три макета аутентификации и базовые примитивы макетов."
locale: "ru"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "7caf170d516dcb5d"
---

# Макеты {#layouts}

Макеты — это компоненты-оболочки страниц: они отвечают за каркас интерфейса (боковую панель, шапку, подвал) и размещают содержимое вашего маршрута (обычно `<Outlet />` из react-router).

Всё располагается по **единому** подпути `@omnitron-dev/prism/layouts`. Глубоких импортов `/layouts/dashboard`, `/layouts/auth` или `/layouts/core` **не существует** — карта `exports` пакета объявляет только `./layouts`, поэтому глубокие импорты не разрешатся.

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
| `DashboardLayout` | Полная оболочка приложения — боковая / верхняя / комбинированная навигация + шапка + содержимое |
| `DashboardContent` | Обёртка содержимого с отступами для использования внутри `<main>` панели управления |
| `PanelLayout` / `SidebarToggle` | Вложенная навигация с независимым состоянием сворачивания и общим краевым элементом управления |
| `Sidenav` / `MobileSidenav` | Десктопная / мобильная боковая панель (отрисовывается компонентом `DashboardLayout`) |
| `AuthCenteredLayout` | Оболочка аутентификации с центрированной карточкой (вход / регистрация / сброс пароля) |
| `AuthSplitLayout` | Оболочка аутентификации с разделённым экраном (иллюстрация + форма) |
| `AuthSimpleLayout` | Минималистичная оболочка для аутентификации, страниц ошибок и обслуживания |
| `LayoutProvider` | Провайдер контекста, хранящий конфигурацию макета и состояние навигации |
| `LayoutSection` / `MainSection` | Структурные примитивы для пользовательских оболочек |
| `HeaderSection` / `HeaderToolbar` | Фиксированная шапка на основе слотов |
| `UserMenu` | Выпадающее меню учётной записи с аватаром-триггером для слота `rightArea` шапки |

Единого компонента `<AuthLayout>` **нет** (есть только _типы_ `AuthLayoutProps` / `AuthLayoutVariant`), как и **нет** `<CoreLayout>` — минимальная оболочка собирается из `LayoutSection` + `HeaderSection`, либо можно воспользоваться `AuthSimpleLayout`.

## Вторичная навигация с помощью `<PanelLayout>` {#secondary-navigation-with-panellayout}

Используйте один компонент `DashboardLayout` на всё приложение и размещайте внутри него `PanelLayout` для оглавлений корпусов, навигации по документам, индексов графов или инструментов администрирования. Каждая панель может сворачиваться независимо. Основной редактор остаётся смонтированным при сворачивании панели или открытии её мобильной выдвижной панели. Передайте панель в виде функции, чтобы обеспечить компактную навигацию с сохранением того же компонента и его состояния. Обычный узел React при сворачивании остаётся смонтированным, но скрытым. Мобильные выдвижные панели сохраняют своё содержимое между открытиями.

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

Компонент `PanelLayout` не требует маршрутизатора. Свойство `navigationKey` закрывает мобильную выдвижную панель после изменения выбора в хосте; приложения с маршрутизацией могут передавать `useLocation().key`. Это не сбрасывает пользовательские настройки для десктопа. Используйте отдельные значения `persistKey` для боковой панели приложения и для каждого типа вложенной панели. Брейкпоинт для десктопа по умолчанию — `md`, ширина в развёрнутом виде — 264 px, а отступ фиксации — 88 px. Ширина компактной полосы составляет 64 px. Её высота одинакова в обоих режимах: по умолчанию `calc(100dvh - (offset + 24px))`. При необходимости переопределяйте `height` для встроенных областей (например, графа), а также `collapsedWidth`, `layoutQuery`, `width`, `offset` и `sx`. `DocSidebar` поддерживает режим `compact`, полные подсказки и метки доступности, идентификацию активного раздела и необязательные значения `shortLabel` для элементов. Скрывайте вспомогательные элементы поиска вместо их размонтирования, если важно сохранить состояние ввода. Панель управления и вложенные панели совместно используют `SidebarToggle` и стилизованный `Scrollbar`; стилизация полос прокрутки также применяется к вложенным областям переполнения через базовый CSS Prism. При использовании точного указателя ползунки проявляются при наведении курсора или фокусе клавиатуры внутри области без изменения раскладки. Сенсорный ввод сохраняет видимость нативных элементов управления; режим принудительных цветов (`forced-colors`) сохраняет нативные цвета и размеры.

Компонент использует нативные элементы управления MUI и общее хранилище настроек Prism, включая его резервный механизм на случай сбоя хранилища. Содержимое панели может перемонтироваться при пересечении мобильного брейкпоинта; выносите долговременные черновики и состояние поиска во владеющую функциональность.

Свойство `DashboardLayout.labels` локализует метки открытия и закрытия навигации, сворачивания и разворачивания, основного ориентира и ссылки пропуска навигации. `slotProps.main.id` и `className` интегрируются с управлением фокусом и навигацией по фрагментам в приложении. Мобильная выдвижная панель закрывается при реальном переходе маршрутизатора; свёрнутые пункты сохраняют доступные имена и значения `aria-current`. Публичный веб-сайт и рабочее пространство должны отрисовывать отдельные оболочки, а не помещать всё приложение внутрь ограниченного маркетингового контейнера.

## `<DashboardLayout>` {#dashboardlayout}

Оболочка консоли администратора / оператора. Она оборачивает дочерние элементы в [`LayoutProvider`](#layoutprovider) и отрисовывает шапку вместе с боковой навигацией, верхней навигацией или обеими сразу — в зависимости от `initialConfig.navigationMenuType` (по умолчанию `'sidenav'`).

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

### Ограниченные рабочие пространства {#bounded-workspaces}

Для терминалов, редакторов и инфраструктурных консолей установите `contentMode="workspace"`. Оболочка использует высоту `100dvh`, удерживает шапку и подвал в пределах доступной высоты и задаёт основной области `minHeight: 0` со скрытым переполнением. Дочерние элементы должны использовать flex-размеры с `minHeight: 0` и `minWidth: 0`; размещайте прокрутку на той панели, которой она принадлежит. Для прокрутки обычных страниц внутри той же оболочки используйте `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Режим `document` по умолчанию сохраняет обычную прокрутку страницы для остальных приложений.

### Свойства {#props}

| Свойство | Тип | По умолчанию | Примечания |
| -------- | --- | ------------ | ---------- |
| `children` | `ReactNode` | — | Содержимое страницы (ваш `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Поток документа или оболочка, ограниченная областью просмотра, где прокруткой управляют сами панели |
| `navData` | `LayoutNavData` | — | Дерево навигации — `LayoutNavSection[]` (см. ниже) |
| `headerSlots` | `HeaderSlots` | — | Содержимое шапки по слотам (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Логотип, отображаемый в боковой панели (и в левом слоте мобильной шапки) |
| `compactLogo` | `ReactNode` | — | Компактный логотип для свёрнутых / мини-панелей навигации |
| `labels` | `Partial<DashboardLabels>` | — | Локализованные доступные метки для элементов управления навигацией оболочки |
| `footer` | `ReactNode` | — | Отрисовывается в нижней части основной колонки |
| `sidenavFooter` | `ReactNode` | — | Содержимое подвала, закреплённое внутри боковой панели |
| `layoutQuery` | `Breakpoint` | `'lg'` | Брейкпоинт, начиная с которого отображается десктопная боковая панель и скрываются мобильная выдвижная панель с кнопкой меню |
| `initialConfig` | `Partial<LayoutConfig>` | — | Начальная конфигурация макета (тип навигации, вариант боковой панели, цвет навигации и т. д.) |
| `persistKey` | `string` | — | Если задано, состояние свёрнутости боковой панели сохраняется в `localStorage` под этим ключом. Используйте уникальный ключ для каждого макета (например, `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` передаётся в `HeaderSection`; `main` принимает `{ id, className, sx, disablePadding, maxWidth }` |

Свойств `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles` **не существует**. Шапка формируется через `headerSlots`; логотип передаётся через `logo`; навигация использует `navData`; а видимость пунктов навигации задаётся индивидуально для каждого элемента через `allowedRoles` / `allowedPermissions` (см. [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Кнопка мобильного меню добавляется автоматически"}
Когда активна боковая навигация, `DashboardLayout` автоматически вставляет кнопку-гамбургер `<IconButton>` в слот `leftArea` шапки на экранах уже `layoutQuery` (она переключает мобильную выдвижную панель). Вам не нужно добавлять её вручную — всё, что вы передаёте в `headerSlots.leftArea`, отрисовывается **после** неё.
:::

### `LayoutNavData` {#layoutnavdata}

Навигация представляет собой список **разделов**, каждый из которых содержит необязательный подзаголовок и список элементов:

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

Боковая и верхняя навигация подсвечивают раздел для текущего пути URL. Начиная с Prism 0.4.15, внутренняя ссылка может содержать фильтр или фрагмент и при этом отмечать свой раздел как активный. Например, ссылка на `/projects/reports/apps?stack=dev` остаётся подсвеченной на `/projects/reports/apps/dev/api`.

- **Точное совпадение** сравнивает сегменты пути после удаления строки запроса, фрагмента и завершающего слеша.
- **`deepMatch`** по умолчанию также сопоставляет дочерние пути. Используйте `deepMatch: false` на обзорной странице рабочего пространства, чтобы при открытии дочернего раздела подсветка переходила туда.
- **`selectionPrefix`** добавляет буквальный префикс для альтернативного URL. Пункт с адресом `/communities` может использовать `selectionPrefix: '/c/'`, чтобы оставаться активным на `/c/opensource`. Завершающий слеш отличает этот префикс от `/calendar`.

Элементы с `children` отрисовываются как встроенные раскрывающиеся группы; родительский элемент остаётся подсвеченным, пока активен хотя бы один из его потомков.

### Поведение {#behaviour}

- **Тип навигации** — `initialConfig.navigationMenuType` выбирает `'sidenav'` (по умолчанию), `'topnav'` или `'combo'` (оба варианта). Режимы sidenav и combo отрисовывают `Sidenav` + `MobileSidenav`; topnav и combo отрисовывают панель `Topnav`.
- **Варианты боковой панели** — `initialConfig.sidenavVariant` принимает значения `'default'`, `'mini'` или `'stacked'`; значения ширины берутся из `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Адаптивность** — на брейкпоинте `layoutQuery` и выше отображается десктопная панель `Sidenav`, а основное содержимое смещается на ширину панели; ниже этого порога боковая панель превращается в выдвижную панель `MobileSidenav`, переключаемую встроенной кнопкой меню в шапке. `MobileSidenav` определяет брейкпоинты через `useTheme()` (работает как с пользовательской темой, так и с темой MUI по умолчанию) и мгновенно закрывает любую открытую выдвижную панель (`transitionDuration: 0`, освобождая модальную ловушку фокуса и блокировку прокрутки `body`), когда область просмотра расширяется до `layoutQuery` или меняется маршрут.
- **Сохранение свёрнутого состояния** — переключение свёрнутого состояния сохраняется в хранилище настроек под ключом `persistKey` (и восстанавливается при монтировании). Без `persistKey` состояние хранится только в памяти.
- **Доступность** — отрисовывает ссылку пропуска навигации `SkipLink` на `#main-content`, ориентир `role="main"` и ARIA-метки для шапки и навигации.

### `DashboardContent` {#dashboardcontent}

Необязательная обёртка с отступами для содержимого, отрисовываемого внутри `<main>` панели управления (удобна, когда вы не передаёте `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Свойство | Тип | По умолчанию |
| -------- | --- | ------------ |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Плотность макета {#layout-density}

Плотность — это параметр в хранилище настроек Prism, а не свойство макета; для чтения и записи используйте `useSettingsStore`:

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

Тип `ComponentDensity` имеет значения `'compact' | 'standard' | 'comfortable'`. Таблицы, списки и формы реагируют на него через токены отступов темы.

## Макеты аутентификации {#auth-layouts}

Предусмотрены три оболочки для аутентификации. Все они используют общий паттерн заголовка со ссылкой на справку, но различаются оформлением формы. Ни одна из них не требует `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Форма в карточке по центру на мягком градиентном фоне — вариант по умолчанию для страниц входа, регистрации, сброса пароля и подтверждения.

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
| -------- | --- | ------------ |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Сопутствующий компонент: `AuthCenteredContent` — автономная обёртка-карточка (`children`, `maxWidth = 420`, `sx`) для построения собственной центрированной оболочки.

### `<AuthSplitLayout>` {#authsplitlayout}

Разделённый экран: панель с брендовой иллюстрацией слева (скрывается ниже `md`) и форма справа. Включает встроенную ссылку на справку в заголовке.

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
| -------- | --- | ------------ |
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

Панель с иллюстрацией скрывается ниже контрольной точки `md`; в этом случае форма занимает всю ширину. Сопутствующие компоненты `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) и `AuthSplitContent` (`children` / `maxWidth` / `sx`) позволяют собрать собственный разделённый макет.

### `<AuthSimpleLayout>` {#authsimplelayout}

Минималистичная оболочка только с заголовком и ссылкой на справку — подходит для страниц ошибок (404 / 500), страниц технического обслуживания или компактных форм аутентификации.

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
| -------- | --- | ------------ |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

При включённом `compact` содержимое центрируется в колонке шириной `448px`; в противном случае оно заполняет `<Container maxWidth={maxWidth}>`. Сопутствующий компонент: `SimpleCompactContent` (`children` / `sx`) — отдельная компактная обёртка.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` монтирует `LayoutProvider` автоматически. Используйте его напрямую только в том случае, если вы создаёте собственную оболочку в стиле панели управления из примитивов и вам нужен доступ к конфигурации макета и состоянию навигации.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Свойство | Тип | По умолчанию |
| -------- | --- | ------------ |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` хранит следующие поля: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`), `sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`, `topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`), `drawerOpen`, `drawerWidth` и `compactLayout`.

### Хуки {#hooks}

| Хук | Возвращаемое значение |
| --- | --------------------- |
| `useLayoutContext()` | Полный контекст: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Выбрасывает исключение за пределами `LayoutProvider`. |
| `useLayoutConfig()` | Только текущий объект `LayoutConfig`. |
| `useSidenavVisible()` | `true` для `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` для `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` для указанного пути (передайте `useLocation().pathname` из вашего маршрутизатора). |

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

Если ни одна из готовых оболочек не подходит, соберите собственную из базовых примитивов. Отдельного компонента `<CoreLayout>` нет — корневым контейнером служит `LayoutSection`, заголовком со слотами — `HeaderSection`, а областью основного содержимого с отступами — `MainSection` (`<main>`).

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

| Свойство | Тип | Примечания |
| -------- | --- | ---------- |
| `headerSection` | `ReactNode` | Отображается в верхней части |
| `sidebarSection` | `ReactNode` | При наличии формирует flex-строку из боковой панели и основной области |
| `footerSection` | `ReactNode` | Отображается в нижней части основной колонки |
| `children` | `ReactNode` | Основное содержимое |
| `cssVars` | `Record<string, string \| number>` | Переопределение CSS-переменных макета |
| `sx` | `SxProps<Theme>` | — |

`MainSection` принимает только `children` + `sx` (flex-колонка `<main>` с внутренними отступами).

### `HeaderSection` {#headersection}

Закреплённый `AppBar` на основе слотов с эффектом размытия и тени при прокрутке. Используется внутри макетов панели управления и оболочек аутентификации (разделённой и простой), но также может применяться самостоятельно.

| Свойство | Тип | По умолчанию | Примечания |
| -------- | --- | ------------ | ---------- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` для каждого слота + `container` | — | Стилизация каждого слота |
| `disableSticky` | `boolean` | `false` | Использовать `position="static"` |
| `disableOffset` | `boolean` | `false` | Отключить фоновый слой с размытием при прокрутке |
| `disableElevation` | `boolean` | `false` | Отключить тень при прокрутке |
| `containerized` | `boolean` | `false` | Обернуть панель инструментов в `Container` с ограничением максимальной ширины |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Ширина контейнера при включённом `containerized` |
| `sx` | `SxProps<Theme>` | — | — |

Сопутствующий компонент `HeaderToolbar` (`children` / `sx`) представляет собой чистую панель инструментов без обёртки `AppBar`.

### `UserMenu` {#usermenu}

Выпадающее меню учётной записи, открывающееся по нажатию на аватар, предназначенное для слота `rightArea` в заголовке.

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
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Каждый элемент `UserMenuItem` имеет структуру `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Комбинирование макетов в одном приложении {#mixing-layouts-in-one-app}

Макеты — это обычные обёртки для элементов маршрутов; всё остальное берёт на себя react-router 7:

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

(`ConsoleShell` — это обёртка `DashboardLayout`, показанная в начале этой страницы; она рендерит `<Outlet />` для совпавших дочерних маршрутов.)

## Смотрите также {#see-also}

- [Блоки](./blocks.md) — составные компоненты, которые часто размещаются внутри макетов
- [Каталог компонентов](./components.md) — компоненты, используемые в пользовательских макетах
- [Тема](./theme.md) — токены плотности и отступов
