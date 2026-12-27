---
sidebar_position: 4
id: "ru/frontend/prism/layouts"
slug: "/ru/docs/frontend/prism/layouts"
title: "Макеты"
description: "DashboardLayout, три макета аутентификации и базовые примитивы макетов."
locale: "ru"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "038d045f41720dd7"
---

# Макеты {#layouts}

Макеты — это компоненты-оболочки страниц: они отвечают за каркас интерфейса (боковую панель, шапку, подвал) и подставляют внутрь содержимое вашего маршрута (обычно `<Outlet />` из react-router).

Всё находится в **едином** подпути `@omnitron-dev/prism/layouts`. Глубоких импортов `/layouts/dashboard`, `/layouts/auth` или `/layouts/core` **не существует** — карта `exports` пакета объявляет только `./layouts`, поэтому глубокие импорты не разрешатся.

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
| `DashboardLayout` | Полная оболочка приложения — боковая / верхняя навигация / комбо + шапка + содержимое |
| `DashboardContent` | Обёртка содержимого с отступами для использования внутри `<main>` дашборда |
| `PanelLayout` / `SidebarToggle` | Вложенная навигация с независимым состоянием сворачивания и общим элементом управления у края |
| `Sidenav` / `MobileSidenav` | Десктопная / мобильная боковая панель (отрисовывается компонентом `DashboardLayout`) |
| `AuthCenteredLayout` | Оболочка аутентификации с центрированной карточкой (вход / регистрация / сброс пароля) |
| `AuthSplitLayout` | Оболочка аутентификации с разделённым экраном (иллюстрация + форма) |
| `AuthSimpleLayout` | Минималистичная оболочка для аутентификации / страниц ошибок / режима обслуживания |
| `LayoutProvider` | Провайдер контекста, хранящий конфигурацию макета и состояние навигации |
| `LayoutSection` / `MainSection` | Структурные примитивы для создания собственных оболочек |
| `HeaderSection` / `HeaderToolbar` | Фиксированная шапка на основе слотов |
| `UserMenu` | Выпадающее меню аккаунта с триггером-аватаром для слота `rightArea` шапки |

Единого компонента `<AuthLayout>` **не существует** (есть только _типы_ `AuthLayoutProps` / `AuthLayoutVariant`), как и `<CoreLayout>` — минималистичная оболочка собирается из `LayoutSection` + `HeaderSection`, либо используется `AuthSimpleLayout`.

## Вторичная навигация с `<PanelLayout>` {#secondary-navigation-with-panellayout}

Используйте один `DashboardLayout` для всего приложения и размещайте внутри него `PanelLayout` для оглавления корпуса материалов, навигации по документам, индексов графа или инструментов администрирования. Каждая панель может сворачиваться независимо. Основной редактор остаётся смонтированным, когда панель сворачивается или открывается её мобильный drawer. Передавайте панель в виде функции, чтобы обеспечить компактную навигацию с сохранением того же компонента и его состояния. Обычный React-узел остаётся смонтированным, но скрытым в свёрнутом состоянии. Мобильные drawer-панели сохраняют своё содержимое между открытиями.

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

`PanelLayout` не требует роутера. `navigationKey` закрывает мобильный drawer после того, как хост изменяет выбор; приложения с маршрутизацией могут передавать `useLocation().key`. Это не сбрасывает десктопную настройку. Используйте отдельные значения `persistKey` для боковой панели приложения и для каждого типа вложенной панели. Контрольная точка для десктопа по умолчанию — `md`, ширина в развёрнутом виде — 264 px, а отступ прилипания — 88 px. Ширина компактной полосы составляет 64 px. Высота одинакова в обоих режимах: по умолчанию `calc(100dvh - (offset + 24px))`. При необходимости переопределяйте `height` для встроенных поверхностей (например, графа), а также `collapsedWidth`, `layoutQuery`, `width`, `offset` и `sx`. `DocSidebar` поддерживает `compact`, полные подсказки и метки доступности, идентификатор активного раздела и необязательные значения `shortLabel` для элементов. Скрывайте вспомогательные элементы поиска вместо их размонтирования, когда важно сохранить введённое состояние. Дашборд и вложенные панели совместно используют `SidebarToggle` и тематический `Scrollbar`; стилизация полос прокрутки также применяется к вложенным областям с переполнением через CSS baseline в Prism. При использовании точного указателя ползунки появляются при наведении или фокусе с клавиатуры внутри области без изменения раскладки. Сенсорный ввод оставляет нативные элементы управления видимыми; режим принудительных цветов сохраняет нативные цвета и размеры.

Компонент использует нативные элементы управления MUI и общее хранилище настроек Prism, включая его резервный механизм при сбое хранилища. Тело панели может перемонтироваться при пересечении мобильной контрольной точки; выносите долговременные черновики и состояние поиска во владеющую функцией область.

`DashboardLayout.labels` локализует открытие/закрытие навигации, сворачивание/разворачивание, ориентир `main` и ссылку пропуска. `slotProps.main.id` и `className` интегрируются с управлением фокусом и фрагментной навигацией приложения. Его мобильный drawer закрывается при фактическом переходе роутера; свёрнутые пункты сохраняют доступные имена и значения `aria-current`. Публичный сайт и рабочее пространство должны рендерить отдельные оболочки, а не размещать всё приложение внутри ограниченного маркетингового контейнера.

## `<DashboardLayout>` {#dashboardlayout}

Оболочка для консоли администратора или оператора. Она оборачивает дочерние элементы в [`LayoutProvider`](#layoutprovider) и отрисовывает шапку вместе с боковой навигацией (`sidenav`), верхней навигацией (`topnav`) или обеими — в зависимости от `initialConfig.navigationMenuType` (по умолчанию `'sidenav'`).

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

Для терминалов, редакторов и консолей инфраструктуры задайте `contentMode="workspace"`. Оболочка использует высоту `100dvh`, удерживает шапку и подвал в пределах доступной высоты и задаёт основной области `minHeight: 0` и скрытое переполнение. Дочерние элементы должны использовать flex-размеры с `minHeight: 0` и `minWidth: 0`; прокрутку размещайте на той панели, которая за неё отвечает. Чтобы прокручивать обычные страницы внутри той же оболочки, используйте `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Режим по умолчанию `document` сохраняет обычную прокрутку страницы для остальных приложений.

### Пропсы {#props}

| Проп | Тип | По умолчанию | Примечания |
| ---- | --- | ------------ | ---------- |
| `children` | `ReactNode` | — | Содержимое страницы (ваш `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Поток документа или ограниченная областью просмотра оболочка, в которой за прокрутку отвечают отдельные панели |
| `navData` | `LayoutNavData` | — | Дерево навигации — `LayoutNavSection[]` (см. ниже) |
| `headerSlots` | `HeaderSlots` | — | Содержимое шапки по слотам (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Логотип, отображаемый в боковой панели (и в левом слоте мобильной шапки) |
| `footer` | `ReactNode` | — | Отрисовывается в нижней части основной колонки |
| `sidenavFooter` | `ReactNode` | — | Содержимое подвала, закреплённое внутри боковой панели |
| `layoutQuery` | `Breakpoint` | `'lg'` | Контрольная точка, начиная с которой отображается десктопная боковая панель и скрывается мобильный drawer / кнопка меню |
| `initialConfig` | `Partial<LayoutConfig>` | — | Начальная конфигурация макета (тип навигации, вариант боковой панели, цвет навигации и т. д.) |
| `persistKey` | `string` | — | Если задан, состояние свёрнутости боковой панели сохраняется в `localStorage` под этим ключом. Используйте уникальный ключ для каждого макета (например, `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` передаётся в `HeaderSection`; `main` принимает `{ sx, disablePadding, maxWidth }` |

Свойств `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles` **не существует**. Шапка собирается через `headerSlots`; логотип передаётся через `logo`; навигация использует `navData`; а видимость пунктов навигации задаётся для каждого элемента через `allowedRoles` / `allowedPermissions` (см. [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Кнопка мобильного меню добавляется автоматически"}
Когда активна боковая панель, `DashboardLayout` автоматически вставляет `<IconButton>` с иконкой «гамбургер» в `leftArea` шапки при ширине экрана ниже `layoutQuery` (она переключает мобильный drawer). Вам не нужно добавлять её самостоятельно — всё, что вы передаёте в `headerSlots.leftArea`, отрисовывается **после** неё.
:::

### `LayoutNavData` {#layoutnavdata}

Навигация представляет собой список **секций**, каждая из которых содержит необязательный подзаголовок и список пунктов:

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

Боковая и верхняя навигация подсвечивают раздел для текущего пути. Начиная с Prism 0.4.15 внутренняя ссылка может содержать фильтр или фрагмент и при этом оставаться отмеченной как активная. Например, ссылка на `/projects/reports/apps?stack=dev` остаётся подсвеченной на `/projects/reports/apps/dev/api`.

- **Точное совпадение** сравнивает сегменты пути после удаления строки запроса, фрагмента и завершающего слэша.
- **`deepMatch`** по умолчанию также сопоставляет дочерние пути. Используйте `deepMatch: false` на обзорной странице рабочего пространства, чтобы при открытии дочернего раздела подсветка переходила на него.
- **`selectionPrefix`** добавляет буквальный префикс для альтернативного URL. Пункт `/communities` может использовать `selectionPrefix: '/c/'`, чтобы оставаться активным на `/c/opensource`. Завершающий слэш отличает этот префикс от `/calendar`.

Элементы с `children` отрисовываются как встроенные раскрывающиеся группы; родительский элемент остаётся подсвеченным, пока активен один из его потомков.

### Поведение {#behaviour}

- **Тип навигации** — `initialConfig.navigationMenuType` выбирает `'sidenav'` (по умолчанию), `'topnav'` или `'combo'` (оба варианта). Режимы `sidenav` и `combo` отрисовывают `Sidenav` + `MobileSidenav`; режимы `topnav` и `combo` отрисовывают панель `Topnav`.
- **Варианты боковой панели** — `initialConfig.sidenavVariant` принимает значения `'default'`, `'mini'` или `'stacked'`; ширина задаётся через `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Адаптивность** — на ширине `layoutQuery` и выше отображается десктопный `Sidenav`, а основное содержимое смещается на ширину панели; ниже этой точки боковая панель превращается в drawer `MobileSidenav`, переключаемый автоматически добавленной кнопкой меню в шапке.
- **Сохранение свёрнутого состояния** — переключение свёрнутости сохраняется в хранилище настроек под ключом `persistKey` (и восстанавливается при монтировании). Без `persistKey` состояние свёрнутости хранится только в памяти.
- **Доступность** — отрисовывает `SkipLink` к `#main-content`, ориентир `role="main"` и ARIA-метки для шапки и навигации.

### `DashboardContent` {#dashboardcontent}

Необязательная обёртка с отступами для содержимого, отрисовываемого внутри `<main>` дашборда (удобна, когда вы не передаёте `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Проп | Тип | По умолчанию |
| ---- | --- | ------------ |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Плотность макета {#layout-density}

Плотность — это параметр в хранилище настроек Prism, а не проп макета; читать и изменять его нужно через `useSettingsStore`:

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

`ComponentDensity` принимает значения `'compact' | 'standard' | 'comfortable'`. Таблицы, списки и формы реагируют на неё через токены отступов темы.

## Макеты аутентификации {#auth-layouts}

Существуют три оболочки аутентификации. Все они используют общий шаблон шапки со ссылкой на справку, но различаются тем, как оформлена форма. Ни одной из них не требуется `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Центрированная карточка с формой на мягком градиенте — вариант по умолчанию для входа, регистрации, сброса пароля и подтверждения.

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

| Проп | Тип | По умолчанию |
| ---- | --- | ------------ |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Компаньон: `AuthCenteredContent` — автономная обёртка-карточка (`children`, `maxWidth = 420`, `sx`) для сборки собственной центрированной оболочки.

### `<AuthSplitLayout>` {#authsplitlayout}

Разделённый экран: слева область с фирменной иллюстрацией (скрывается ниже `md`), справа форма. Включает встроенную ссылку на справку в шапке.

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

| Проп | Тип | По умолчанию |
| ---- | --- | ------------ |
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

Область с иллюстрацией скрывается ниже контрольной точки `md`; после этого форма занимает всю ширину. Компаньоны `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) и `AuthSplitContent` (`children` / `maxWidth` / `sx`) позволяют собрать собственный разделённый макет.

### `<AuthSimpleLayout>` {#authsimplelayout}

Минималистичная оболочка только с шапкой и ссылкой на справку — для страниц ошибок (404 / 500), страниц технического обслуживания или компактных форм аутентификации.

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

| Проп | Тип | По умолчанию |
| ---- | --- | ------------ |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

При `compact` содержимое центрируется в колонке шириной `448px`; в противном случае оно заполняет `<Container maxWidth={maxWidth}>`. Компаньон: `SimpleCompactContent` (`children` / `sx`) для использования компактной обёртки отдельно.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` автоматически монтирует `LayoutProvider`. Используйте его напрямую
только в том случае, если вы собираете собственный каркас в стиле панели управления из примитивов
и вам нужен доступ к конфигурации макета и состоянию навигации.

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

`LayoutConfig` содержит: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth` и `compactLayout`.

### Хуки {#hooks}

| Хук | Возвращает |
| --- | ---------- |
| `useLayoutContext()` | Полный контекст: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Выбрасывает исключение вне `LayoutProvider`. |
| `useLayoutConfig()` | Только текущий объект `LayoutConfig`. |
| `useSidenavVisible()` | `true` для `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` для `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` для заданного пути (передайте `useLocation().pathname` из вашего маршрутизатора). |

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

## Базовые примитивы (пользовательские каркасы) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="ru" />

Когда ни один из готовых каркасов не подходит, соберите собственный из базовых
примитивов. Компонента `<CoreLayout>` не существует — корневым контейнером служит
`LayoutSection`, заголовком со слотами выступает `HeaderSection`, а `MainSection`
представляет собой элемент `<main>` с внутренними отступами.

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
| `headerSection` | `ReactNode` | Отрисовывается в верхней части |
| `sidebarSection` | `ReactNode` | При наличии отрисовывает flex-ряд из боковой панели и основной области |
| `footerSection` | `ReactNode` | Отрисовывается в нижней части основной колонки |
| `children` | `ReactNode` | Основное содержимое |
| `cssVars` | `Record<string, string \| number>` | Переопределение CSS-переменных макета |
| `sx` | `SxProps<Theme>` | — |

`MainSection` принимает только `children` и `sx` (flex-колонка `<main>` с внутренними отступами).

### `HeaderSection` {#headersection}

Закреплённая (`sticky`) панель `AppBar` на основе слотов с эффектом размытия и тени при прокрутке. Используется
внутри макетов панели управления и макетов аутентификации (`split` / `simple`); может применяться
самостоятельно.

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

Сопутствующий компонент `HeaderToolbar` (`children` / `sx`) — это чистая панель инструментов
без обёртки `AppBar`.

### `UserMenu` {#usermenu}

Выпадающее меню учётной записи с аватаром в качестве триггера, предназначенное для слота `rightArea` в шапке.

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

Каждый элемент `UserMenuItem` имеет вид `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Совмещение макетов в одном приложении {#mixing-layouts-in-one-app}

Макеты — это обычные обёртки для элементов маршрута, всё остальное берёт на себя react-router 7:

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

(`ConsoleShell` — это обёртка над `DashboardLayout`, показанная в начале этой
страницы; она отрисовывает `<Outlet />` для совпавших дочерних маршрутов.)

## Смотрите также {#see-also}

- [Блоки](./blocks.md) — составные компоненты, которые часто размещаются внутри макетов
- [Каталог компонентов](./components.md) — компоненты, используемые в пользовательских макетах
- [Тема](./theme.md) — токены плотности и отступов
