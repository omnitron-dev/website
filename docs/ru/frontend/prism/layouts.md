---
sidebar_position: 4
id: "ru/frontend/prism/layouts"
slug: "/ru/docs/frontend/prism/layouts"
title: "Макеты"
description: "DashboardLayout, три макета аутентификации и базовые примитивы макетов."
locale: "ru"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "81d8c74ae0a92b2c"
---

# Макеты {#layouts}

Макеты — это компоненты оболочки страницы: они управляют внешним каркасом (боковой панелью, шапкой, подвалом) и встраивают содержимое вашего маршрута (обычно это `<Outlet />` из react-router).

Всё находится в **едином** подпути — `@omnitron-dev/prism/layouts`. Глубоких импортов вроде `/layouts/dashboard`, `/layouts/auth` или `/layouts/core` **не существует** — карта `exports` пакета объявляет только `./layouts`, поэтому глубокие импорты не разрешатся.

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
| `DashboardLayout` | Полная оболочка приложения — боковая панель / верхняя панель / комбинированный режим + шапка + содержимое |
| `DashboardContent` | Обёртка с отступами для содержимого внутри `<main>` панели управления |
| `PanelLayout` / `SidebarToggle` | Вложенная навигация с независимым состоянием сворачивания и общим элементом управления на границе панели |
| `Sidenav` / `MobileSidenav` | Десктопная / мобильная боковая панель (отрисовывается компонентом `DashboardLayout`) |
| `AuthCenteredLayout` | Оболочка аутентификации с центрированной карточкой (вход / регистрация / сброс пароля) |
| `AuthSplitLayout` | Оболочка аутентификации с разделённым экраном (иллюстрация + форма) |
| `AuthSimpleLayout` | Минималистичная оболочка для аутентификации, ошибок и страниц обслуживания |
| `LayoutProvider` | Провайдер контекста, хранящий конфигурацию макета и состояние навигации |
| `LayoutSection` / `MainSection` | Структурные примитивы для создания собственных оболочек |
| `HeaderSection` / `HeaderToolbar` | Закреплённая шапка на основе слотов |
| `UserMenu` | Выпадающее меню аккаунта с триггером-аватаром для области `rightArea` в шапке |
| `LayoutGlobalStyles` | Вспомогательный модуль глобальных CSS-переменных макета (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` — это внутренний компонент, который `DashboardLayout` отрисовывает в режимах `'topnav'` и `'combo'`; он не экспортируется из `@omnitron-dev/prism/layouts`.)

Единого компонента `<AuthLayout>` **не существует** (есть только _типы_ `AuthLayoutProps` и `AuthLayoutVariant`), как **нет** и `<CoreLayout>`: минимальная оболочка собирается из `LayoutSection` + `HeaderSection`, либо можно использовать `AuthSimpleLayout`.

## Вторичная навигация с `<PanelLayout>` {#secondary-navigation-with-panellayout}

Используйте один компонент `DashboardLayout` для всего приложения, а внутри него размещайте `PanelLayout` для оглавления корпуса документов, навигации по документации, индексов графа или инструментов администрирования. Каждая панель может сворачиваться независимо. Основной редактор остаётся смонтированным, когда панель сворачивается или открывается её мобильная выдвижная панель. Передайте панель в виде функции, чтобы предоставить компактную навигацию с сохранением того же компонента и его состояния. Обычный узел React при сворачивании остаётся смонтированным, но скрытым. Мобильные выдвижные панели сохраняют своё содержимое между открытиями.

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

`PanelLayout` не требует наличия маршрутизатора. Свойство `navigationKey` закрывает мобильную выдвижную панель после того, как хост меняет выбранный элемент; приложения с маршрутизацией могут передавать `useLocation().key`. Это не сбрасывает настройку для десктопа. Используйте разные значения `persistKey` для боковой панели приложения и каждого типа вложенной панели.

| Свойство | Тип | По умолчанию | Примечания |
| -------- | --- | ------------ | ---------- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (обязательно) | Содержимое вторичной навигации |
| `title` | `string` | — (обязательно) | Заголовок панели и мобильной выдвижной панели |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (обязательно) | Доступные (accessible) подписи для элементов управления |
| `children` | `ReactNode` | — (обязательно) | Основное содержимое рабочей области |
| `defaultCollapsed` | `boolean` | `false` | Начальное свёрнутое состояние на десктопе |
| `persistKey` | `string` | — | Необязательный ключ для сохранения в хранилище настроек |
| `navigationKey` | `string \| number` | — | Закрывает мобильную выдвижную панель при изменении значения |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Ширина развёрнутой и компактной панели (в пикселях) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Переопределение высоты для встраиваемых поверхностей, например графа |
| `layoutQuery` | `Breakpoint` | `'md'` | Контрольная точка десктопа для переключения между постоянной боковой панелью и мобильной выдвижной панелью |
| `offset` | `number` | `88` | Верхний отступ при закреплённом (sticky) позиционировании (в пикселях) |
| `sx` | `SxProps<Theme>` | — | Стили для внешнего контейнера |

`DocSidebar` поддерживает режим `compact`, полные всплывающие подсказки и подписи доступности, идентификатор активного пункта назначения и необязательные значения `shortLabel` для элементов. Скрывайте вспомогательные элементы поиска вместо их размонтирования, когда важно сохранить состояние ввода. Панель управления и вложенные панели совместно используют `SidebarToggle` (`collapsed`, `labels: { expand, collapse }`) и стилизованный `Scrollbar`; оформление полос прокрутки также применяется к вложенным областям переполнения через базовые стили CSS в Prism. При использовании точного указателя (мыши) ползунки появляются при наведении или фокусе с клавиатуры внутри области без изменения раскладки. При сенсорном вводе нативные элементы управления остаются видимыми; режим принудительных цветов (forced-colors) сохраняет нативные цвета и размеры.

Компонент использует нативные элементы управления MUI и общее хранилище настроек Prism, включая его резервный механизм на случай сбоя хранилища. Тело панели может перемонтироваться при пересечении мобильной контрольной точки; выносите долговечные черновики и состояние поиска во владеющую ими функциональную область.

Свойство `DashboardLayout.labels` локализует открытие/закрытие навигации, сворачивание/разворачивание, ориентир `main` и ссылку пропуска к основному содержимому (skip link). Параметры `slotProps.main.id` и `className` интегрируются с управлением фокусом и навигацией по фрагментам в приложении. Мобильная выдвижная панель закрывается при реальном переходе маршрутизатора; свёрнутые пункты назначения сохраняют доступные имена и значения `aria-current`. Публичный веб-сайт и рабочее пространство должны отрисовывать отдельные оболочки, а не помещать всё приложение внутрь ограниченного маркетингового контейнера.

## `<DashboardLayout>` {#dashboardlayout}

Оболочка консоли администратора или оператора. Она оборачивает дочерние элементы в [`LayoutProvider`](#layoutprovider) и отображает заголовок вместе с боковой навигацией (`sidenav`), верхней навигацией (`topnav`) или обеими — в зависимости от `initialConfig.navigationMenuType` (по умолчанию `'sidenav'`).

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

Для терминалов, редакторов и инфраструктурных консолей задайте `contentMode="workspace"`. Оболочка использует высоту `100dvh`, удерживает заголовок и нижний колонтитул в пределах доступной высоты и задаёт основной области `minHeight: 0` и скрытое переполнение (`overflow: hidden`). Дочерние элементы должны использовать flex-размеры с `minHeight: 0` и `minWidth: 0`; прокрутку следует размещать на панели, которая за неё отвечает. Чтобы прокручивать обычные страницы внутри той же оболочки, используйте `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Режим `document` по умолчанию сохраняет обычную прокрутку страницы для остальных приложений.

### Свойства {#props}

| Свойство | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Содержимое страницы (ваш `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Поток документа или оболочка, ограниченная областью просмотра, где прокруткой управляют сами панели |
| `navData` | `LayoutNavData` | — | Дерево навигации — `LayoutNavSection[]` (см. ниже) |
| `headerSlots` | `HeaderSlots` | — | Содержимое заголовка по слотам (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Логотип, отображаемый в десктопной боковой панели и внутри заголовка мобильной выдвижной панели (передайте `headerSlots.leftArea`, чтобы отобразить логотип в верхней панели заголовка) |
| `compactLogo` | `ReactNode` | — | Компактный логотип, отображаемый в свёрнутой или мини-панели навигации |
| `labels` | `Partial<DashboardLabels>` | — | Локализованные метки доступности для элементов управления навигацией оболочки |
| `footer` | `ReactNode` | — | Отображается в нижней части основной колонки |
| `sidenavFooter` | `ReactNode` | — | Содержимое нижнего колонтитула, закреплённое внутри боковой панели |
| `layoutQuery` | `Breakpoint` | `'lg'` | Контрольная точка (`breakpoint`), начиная с которой отображается десктопная боковая панель и скрывается мобильная выдвижная панель с кнопкой меню |
| `initialConfig` | `Partial<LayoutConfig>` | — | Начальная конфигурация макета (тип навигации, вариант боковой панели, цвет навигации и т. д.) |
| `persistKey` | `string` | — | Если задано, свёрнутое состояние боковой панели сохраняется в `localStorage` под этим ключом. Используйте уникальный ключ для каждого макета (например, `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` передаётся в `HeaderSection`; `main` принимает `{ id, className, sx, disablePadding, maxWidth }` |

Свойства `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles` **отсутствуют**. Заголовок формируется через `headerSlots`, логотип передаётся через `logo`, а навигация использует `navData`. Предварительно отфильтруйте `navData` по видимости для ролей и разрешений перед передачей в `DashboardLayout` (элементы `Sidenav` / `Topnav` по умолчанию не проверяют `allowedRoles` или `allowedPermissions` автоматически; см. [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Кнопка мобильного меню добавляется автоматически"}
Когда активна боковая панель, `DashboardLayout` вставляет кнопку-гамбургер `<IconButton>` в `leftArea` заголовка ниже контрольной точки `layoutQuery` (она открывает и закрывает мобильную выдвижную панель). Вам не нужно добавлять её вручную — всё, что вы передадите в `headerSlots.leftArea`, отобразится **после** неё.
:::

### `LayoutNavData` {#layoutnavdata}

Навигация представляет собой список **секций**, каждая из которых содержит необязательный подзаголовок и список элементов:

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

Боковая панель и верхняя навигация подсвечивают секцию для текущего пути (`pathname`). Начиная с Prism 0.4.15, внутренняя ссылка может содержать фильтр или фрагмент и при этом по-прежнему отмечать свою секцию как активную. Например, ссылка на `/projects/reports/apps?stack=dev` остаётся подсвеченной на странице `/projects/reports/apps/dev/api`.

- **Точное совпадение** сравнивает сегменты пути после удаления строки запроса, фрагмента и завершающего слеша.
- **`deepMatch`** по умолчанию также сопоставляет дочерние пути. Используйте `deepMatch: false` для обзорной страницы рабочей области, чтобы при открытии дочернего раздела подсветка переходила на него.
- **`selectionPrefix`** добавляет буквальный префикс для альтернативного URL. Элемент по адресу `/communities` может использовать `selectionPrefix: '/c/'`, чтобы оставаться активным на `/c/opensource`. Завершающий слеш отличает этот префикс от `/calendar`.
- **`current`** (`'page' | 'location' | false`) позволяет выбору, определённому маршрутизатором, переопределять встроенное сопоставление путей (и задавать `aria-current`) согласованно в `Sidenav`, `MobileSidenav` и `Topnav`.
- **`LayoutNavSection.collapsible: true`** сворачивает неактивные секции с несколькими элементами, у которых объявлен `subheader`, в `Sidenav` и `MobileSidenav` (разделяя состояние раскрытия в `LayoutContext`); активная секция, секции с одним элементом и компактная панель с одними иконками остаются развёрнутыми.

Поля `children`, `allowedRoles`, `allowedPermissions`, `badge` и `external` в `v0.4.46` являются полями метаданных уровня типов в `LayoutNavItem`: встроенные рендереры элементов `Sidenav`, `MobileSidenav` и `Topnav` отображают плоский список элементов и **не** разворачивают `children`, не проверяют `allowedRoles`/`allowedPermissions` и не отображают атрибуты `badge`/`external` автоматически. Предварительно отфильтруйте `navData` по ролям и разрешениям пользователя перед передачей в `DashboardLayout` либо создайте собственный `Sidenav` с помощью `renderNavItem` и `useNavActive(pathname).isNestedActive`, если вам нужны вложенные раскрывающиеся группы.

### Поведение {#behaviour}

- **Тип навигации** — `initialConfig.navigationMenuType` выбирает `'sidenav'` (по умолчанию), `'topnav'` или `'combo'` (оба варианта). Режимы `sidenav` и `combo` отображают `Sidenav` + `MobileSidenav`; режимы `topnav` и `combo` отображают панель `Topnav`.
- **Варианты боковой панели** — `initialConfig.sidenavVariant` принимает значения `'default'`, `'mini'` или `'stacked'`; значения ширины берутся из `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`). В `v0.4.46` режим `'stacked'` изменяет только ширину выдвижной панели (он не отображает двухколоночную вторичную панель).
- **Адаптивность** — начиная с контрольной точки `layoutQuery` и выше отображается десктопный `Sidenav`, а основное содержимое смещается на ширину панели; ниже этой точки боковая панель превращается в выдвижную панель `MobileSidenav`, переключаемую встроенной кнопкой меню в заголовке. `MobileSidenav` вычисляет контрольные точки через `useTheme()` (работая как с пользовательской темой, так и с темой MUI по умолчанию), закрывается с `transitionDuration: 0` (мгновенно снимая модальную ловушку фокуса и блокировку прокрутки `body`), когда область просмотра расширяется до `layoutQuery` или активна настройка `prefers-reduced-motion`, и закрывается обычным образом при смене маршрута на мобильном устройстве.
- **Сохранение свёрнутого состояния** — переключение свёрнутости сохраняется в хранилище настроек под ключом `persistKey` (и восстанавливается при монтировании). Без `persistKey` состояние свёрнутости хранится только в памяти.
- **Доступность** — отображает `SkipLink` к `#main-content`, ориентир `role="main"` и ARIA-метки для заголовка и навигации.

### `DashboardContent` {#dashboardcontent}

Необязательная обёртка с отступами для содержимого, отображаемого внутри `<main>` панели управления (удобна, если вы не передаёте `slotProps.main`):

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

Плотность — это параметр в хранилище настроек Prism, а не свойство макета; читайте и изменяйте его с помощью `useSettingsStore`:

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

`ComponentDensity` имеет тип `'compact' | 'standard' | 'comfortable'`. Таблицы, списки и формы реагируют на него через токены отступов темы.

## Макеты аутентификации {#auth-layouts}

Существуют три оболочки для аутентификации. `AuthSplitLayout` и `AuthSimpleLayout` имеют общий заголовок со ссылкой на справку (`showHelp`, `helpUrl`, `helpText`, `settingsButton`), тогда как `AuthCenteredLayout` отображает только необязательный логотип в углу и карточку по центру. Ни одна из них не требует `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Форма в карточке по центру на лёгком градиенте — вариант по умолчанию для страниц входа, регистрации, сброса пароля и подтверждения.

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

Сопутствующий компонент: `AuthCenteredContent` — самостоятельная обёртка карточки (`children`, `maxWidth = 420`, `sx`) для сборки собственной центрированной оболочки.

### `<AuthSplitLayout>` {#authsplitlayout}

Разделённый экран: панель с брендированной иллюстрацией слева (скрывается ниже `md`) и форма справа. Включает встроенную ссылку на справку в заголовке.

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

Панель с иллюстрацией скрывается ниже контрольной точки `md`; в этом случае форма занимает всю ширину. Сопутствующие компоненты `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) и `AuthSplitContent` (`children` / `maxWidth` / `sx`) позволяют собрать собственный разделённый макет.

### `<AuthSimpleLayout>` {#authsimplelayout}

Минималистичная оболочка только с заголовком и ссылкой на справку — для страниц ошибок (404 / 500), страниц технического обслуживания или компактных форм аутентификации.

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

При включённом `compact` содержимое центрируется в колонке шириной `448px`; в противном случае оно заполняет `<Container maxWidth={maxWidth}>`. Сопутствующий компонент: `SimpleCompactContent` (`children` / `sx`) для использования только компактной обёртки.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` монтирует `LayoutProvider` автоматически. Используйте его напрямую только в тех случаях, когда вы собираете собственную оболочку в стиле панели управления из примитивов и вам нужен доступ к конфигурации макета и состоянию навигации.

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

`LayoutConfig` содержит: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`), `sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`, `topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`), `drawerOpen`, `drawerWidth` и `compactLayout`.

### Хуки {#hooks}

| Хук | Возвращает |
| ---- | ------- |
| `useLayoutContext()` | Полный контекст: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Выбрасывает ошибку при вызове вне `LayoutProvider`. |
| `useLayoutConfig()` | Только текущий объект `LayoutConfig`. |
| `useSidenavVisible()` | `true` для `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` для `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` для заданного пути `pathname` (передайте `useLocation().pathname` из вашего маршрутизатора). |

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

Если ни одна из готовых оболочек не подходит, соберите собственную из
базовых примитивов. Компонента `<CoreLayout>` не существует — `LayoutSection`
служит корневым контейнером, `HeaderSection` — шапкой со слотами, а
`MainSection` — элементом `<main>` с внутренними отступами.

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
| `headerSection` | `ReactNode` | Отображается вверху |
| `sidebarSection` | `ReactNode` | При наличии формирует flex-строку из боковой панели и основной области |
| `footerSection` | `ReactNode` | Отображается внизу основной колонки |
| `children` | `ReactNode` | Основное содержимое |
| `cssVars` | `Record<string, string \| number>` | Переопределение CSS-переменных раскладки |
| `sx` | `SxProps<Theme>` | — |

`MainSection` принимает только `children` и `sx` (flex-колонка `<main>` с внутренними отступами).

### `HeaderSection` {#headersection}

Фиксированный при прокрутке `AppBar` на основе слотов с эффектом размытия
и приподнятия при прокрутке. Используется внутри раскладки панели
управления и разделённой/простой раскладок аутентификации; может применяться
самостоятельно.

| Свойство | Тип | По умолчанию | Примечания |
| -------- | --- | ------------ | ---------- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` для каждого слота + `container` + `toolbar` | — | Стилизация каждого слота, контейнера или панели инструментов |
| `disableSticky` | `boolean` | `false` | Использовать `position="static"` |
| `disableOffset` | `boolean` | `false` | Отключить фоновый слой размытия при прокрутке |
| `disableElevation` | `boolean` | `false` | Отключить тень при прокрутке |
| `containerized` | `boolean` | `false` | Обернуть панель инструментов в `Container` с ограничением максимальной ширины |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Ширина контейнера при `containerized` |
| `sx` | `SxProps<Theme>` | — | — |

Сопутствующий компонент `HeaderToolbar` (`children` / `sx`) — это
непосредственно панель инструментов без обёртки `AppBar`.

### `UserMenu` {#usermenu}

Выпадающее меню учётной записи с аватаром в качестве триггера, разработанное для области `rightArea` в шапке.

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

Каждый элемент `UserMenuItem` имеет вид `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Совмещение раскладок в одном приложении {#mixing-layouts-in-one-app}

Раскладки представляют собой обычные обёртки элементов маршрутов — остальное
обрабатывает react-router 7. При использовании `AuthGuard` и `GuestGuard` из
`@omnitron-dev/prism/auth` (или `@omnitron-dev/prism/blocks`) передайте ваш хук
`useAuth`; если же вы импортируете связанные с контекстом гарды из
`@omnitron-dev/netron-react/auth`, `useAuth` считывается из `<AuthProvider>`
автоматически:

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

## См. также {#see-also}

- [Блоки](./blocks.md) — составные компоненты, которые часто размещаются внутри раскладок
- [Каталог компонентов](./components.md) — компоненты, используемые в пользовательских раскладках
- [Тема](./theme.md) — токены плотности и отступов
