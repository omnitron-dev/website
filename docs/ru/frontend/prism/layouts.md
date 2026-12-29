---
sidebar_position: 4
id: "ru/frontend/prism/layouts"
slug: "/ru/docs/frontend/prism/layouts"
title: "Макеты"
description: "DashboardLayout, три макета аутентификации и базовые примитивы макета."
locale: "ru"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "88c2b81fe0d94375"
---

# Макеты {#layouts}

Макеты — это компоненты каркаса страницы: они отвечают за внешнюю оболочку (боковую панель, заголовок, подвал) и встраивают содержимое вашего маршрута (обычно `<Outlet />` из react-router).

Всё находится под **единым** подпутём `@omnitron-dev/prism/layouts`. Глубоких импортов `/layouts/dashboard`, `/layouts/auth` или `/layouts/core` **не существует** — карта `exports` пакета объявляет только `./layouts`, поэтому глубокие импорты не разрешатся.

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
| ------ | ---------- |
| `DashboardLayout` | Полный каркас приложения — боковая / верхняя / комбинированная навигация + заголовок + содержимое |
| `DashboardContent` | Обёртка содержимого с отступами для использования внутри `<main>` панели управления |
| `PanelLayout` / `SidebarToggle` | Вложенная навигация с независимым состоянием сворачивания и общим элементом управления у края |
| `Sidenav` / `MobileSidenav` | Десктопная / мобильная боковая панель (отрисовывается компонентом `DashboardLayout`) |
| `AuthCenteredLayout` | Каркас аутентификации с центрированной карточкой (вход / регистрация / сброс пароля) |
| `AuthSplitLayout` | Каркас аутентификации с разделённым экраном (иллюстрация + форма) |
| `AuthSimpleLayout` | Минималистичный каркас для страниц аутентификации, ошибок и технического обслуживания |
| `LayoutProvider` | Провайдер контекста, хранящий конфигурацию макета и состояние навигации |
| `LayoutSection` / `MainSection` | Структурные примитивы для создания собственных каркасов |
| `HeaderSection` / `HeaderToolbar` | Фиксированный заголовок на основе слотов |
| `UserMenu` | Выпадающее меню учётной записи с аватаром-триггером для области `rightArea` заголовка |
| `LayoutGlobalStyles` | Вспомогательный компонент для глобальных CSS-переменных макета (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` — внутренний компонент, отрисовываемый `DashboardLayout` в режимах `'topnav'` и `'combo'`, который не экспортируется из `@omnitron-dev/prism/layouts`.)

Единого компонента `<AuthLayout>` **не существует** (есть только _тип_ `AuthLayoutProps` / `AuthLayoutVariant`), как и `<CoreLayout>` — минимальный каркас собирается из `LayoutSection` + `HeaderSection`, либо вы используете `AuthSimpleLayout`.

## Вторичная навигация с `<PanelLayout>` {#secondary-navigation-with-panellayout}

Используйте один компонент `DashboardLayout` на уровне приложения и размещайте `PanelLayout` внутри него для оглавления корпуса, навигации по документам, индексов графа или инструментов администрирования. Каждая панель может сворачиваться независимо. Основной редактор остаётся смонтированным, когда панель сворачивается или открывается её мобильная выдвижная панель. Передайте панель в виде функции, чтобы обеспечить компактную навигацию с сохранением того же компонента и его состояния. Обычный узел React при сворачивании остаётся смонтированным, но скрытым. Мобильные выдвижные панели сохраняют своё содержимое между открытиями.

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

`PanelLayout` не требует маршрутизатора. `navigationKey` закрывает мобильную выдвижную панель после того, как хост изменит выбранный элемент; приложения на основе маршрутов могут передавать `useLocation().key`. Это не сбрасывает пользовательскую настройку для десктопа. Используйте разные значения `persistKey` для боковой панели приложения и для каждого типа вложенной панели.

| Свойство | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (обязательно) | Содержимое вторичной навигации |
| `title` | `string` | — (обязательно) | Заголовок панели и мобильной выдвижной панели |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (обязательно) | Подписи доступности для элементов управления |
| `children` | `ReactNode` | — (обязательно) | Содержимое основной рабочей области |
| `defaultCollapsed` | `boolean` | `false` | Начальное свёрнутое состояние на десктопе |
| `persistKey` | `string` | — | Необязательный ключ сохранения в хранилище настроек |
| `navigationKey` | `string \| number` | — | Закрывает мобильную выдвижную панель при изменении |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Ширина развёрнутой и компактной панели (в пикселях) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Переопределение высоты для встраиваемых поверхностей, например графа |
| `layoutQuery` | `Breakpoint` | `'md'` | Точка останова десктопа для переключения между постоянной боковой полосой и мобильной выдвижной панелью |
| `offset` | `number` | `88` | Отступ сверху при фиксации (в пикселях) |
| `sx` | `SxProps<Theme>` | — | Стили для внешнего контейнера |

`DocSidebar` поддерживает режим `compact`, полные подсказки и метки доступности, идентификацию активного пункта назначения и необязательные значения `shortLabel` для элементов. Скрывайте вспомогательные элементы поиска вместо их размонтирования, если важно сохранить введённое состояние. Панель управления и вложенные панели используют общий компонент `SidebarToggle` (`collapsed`, `labels: { expand, collapse }`) и тематический `Scrollbar`; стилизация полос прокрутки также применяется к вложенным областям с переполнением через базовые CSS-стили Prism. При использовании точного указателя ползунки появляются при наведении или фокусе с клавиатуры внутри области без изменения макета. При сенсорном вводе системные элементы управления остаются видимыми; режим принудительных цветов сохраняет системные цвета и размеры.

Он использует нативные элементы управления MUI и общее хранилище настроек Prism, включая резервный механизм на случай сбоя хранилища. Содержимое панели может перемонтироваться при пересечении мобильной точки останова; выносите долговременные черновики и состояние поиска во владеющий модуль.

`DashboardLayout.labels` локализует открытие/закрытие навигации, сворачивание/разворачивание, основной ориентир (landmark) и ссылку пропуска к основному содержимому. `slotProps.main.id` и `className` интегрируются с управлением фокусом и навигацией по фрагментам в приложении. Его мобильная выдвижная панель закрывается при фактическом переходе маршрутизатора; свёрнутые пункты назначения сохраняют доступные имена и значения `aria-current`. Публичный веб-сайт и рабочее пространство должны отрисовывать отдельные каркасы, а не помещать всё приложение внутрь ограниченного маркетингового контейнера.

## `<DashboardLayout>` {#dashboardlayout}

Каркас консоли администратора или оператора. Он оборачивает дочерние элементы в
[`LayoutProvider`](#layoutprovider) и отображает шапку вместе с
боковой панелью (`sidenav`), верхней панелью (`topnav`) или обеими — в зависимости от `initialConfig.navigationMenuType`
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

Для терминалов, редакторов и консолей инфраструктуры задайте `contentMode="workspace"`. Каркас использует высоту `100dvh`, удерживает шапку и подвал в пределах доступной высоты и задаёт для основной области `minHeight: 0` и скрытое переполнение (`overflow: hidden`). Дочерние элементы должны использовать flex-разметку с `minHeight: 0` и `minWidth: 0`; прокрутку следует размещать на той панели, которая за неё отвечает. Чтобы прокручивать обычные страницы внутри того же каркаса, используйте `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Режим `document` (по умолчанию) сохраняет обычную прокрутку страницы для остальных приложений.

### Пропсы {#props}

| Проп | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Содержимое страницы (ваш `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Обычный поток документа или ограниченный областью просмотра каркас, где прокруткой управляют сами панели |
| `navData` | `LayoutNavData` | — | Дерево навигации — `LayoutNavSection[]` (см. ниже) |
| `headerSlots` | `HeaderSlots` | — | Содержимое шапки по слотам (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Логотип в десктопной боковой панели и в заголовке мобильного выдвижного меню (чтобы показать логотип в верхней панели шапки, передайте его в `headerSlots.leftArea`) |
| `compactLogo` | `ReactNode` | — | Компактный логотип для свёрнутых / мини-панелей навигации |
| `labels` | `Partial<DashboardLabels>` | — | Локализованные подписи доступности для элементов управления навигацией каркаса |
| `footer` | `ReactNode` | — | Отображается в нижней части основной колонки |
| `sidenavFooter` | `ReactNode` | — | Содержимое подвала, закреплённое внутри боковой панели |
| `layoutQuery` | `Breakpoint` | `'lg'` | Контрольная точка (`breakpoint`), начиная с которой отображается десктопная боковая панель и скрываются мобильное выдвижное меню и кнопка меню |
| `initialConfig` | `Partial<LayoutConfig>` | — | Начальная конфигурация макета (тип навигации, вариант боковой панели, цвет навигации и т. д.) |
| `persistKey` | `string` | — | Если задан, свёрнутое состояние боковой панели сохраняется в `localStorage` под этим ключом. Используйте уникальный ключ для каждого макета (например, `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` передаётся в `HeaderSection`; `main` принимает `{ id, className, sx, disablePadding, maxWidth }` |

Пропсов `brand`, `navItems`, `topRight`, `topLeft`,
`sidebarWidth`, `defaultCollapsed`, `persistCollapse`,
`showBreadcrumbs` и `userRoles` **не существует**. Шапка формируется через
`headerSlots`, логотип передаётся через `logo`, а навигация использует `navData`.
Отфильтруйте `navData` по ролям и правам доступа заранее перед передачей в
`DashboardLayout` (стандартные элементы `Sidenav` / `Topnav` не проверяют
`allowedRoles` и `allowedPermissions` автоматически; см.
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="Кнопка мобильного меню добавляется автоматически"}
Когда боковая панель активна, `DashboardLayout` автоматически вставляет кнопку-гамбургер
`<IconButton>` в `leftArea` шапки ниже `layoutQuery` (она
переключает мобильное выдвижное меню). Вам не нужно добавлять её вручную —
всё, что вы передадите в `headerSlots.leftArea`, отобразится **после** неё.
:::

### `LayoutNavData` {#layoutnavdata}

Навигация представляет собой список **разделов**, каждый из которых содержит необязательный подзаголовок
и список пунктов:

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

Боковая и верхняя навигация подсвечивают раздел для текущего пути URL (`pathname`). Начиная с Prism 0.4.15 внутренняя ссылка может содержать фильтр или фрагмент и при этом отмечать свой раздел как активный. Например, ссылка на `/projects/reports/apps?stack=dev` остаётся подсвеченной на `/projects/reports/apps/dev/api`.

- **Точное совпадение** сравнивает сегменты пути после удаления строки запроса, фрагмента и завершающего слеша.
- **`deepMatch`** по умолчанию также сопоставляет дочерние пути. Используйте `deepMatch: false` на обзорной странице рабочего пространства, чтобы при открытии дочернего раздела подсветка переходила на него.
- **`selectionPrefix`** добавляет буквальный префикс для альтернативного URL. Пункт `/communities` может использовать `selectionPrefix: '/c/'`, чтобы оставаться активным на `/c/opensource`. Завершающий слеш отличает этот префикс от `/calendar`.

`children`, `allowedRoles`, `allowedPermissions`, `badge` и `external` являются
метаданными уровня типов в `LayoutNavItem` в версии `v0.4.43`: встроенные
рендереры элементов `Sidenav`, `MobileSidenav` и `Topnav` отображают плоский список пунктов и
**не** раскрывают `children`, не вычисляют `allowedRoles`/`allowedPermissions` и не
отрисовывают атрибуты `badge`/`external` автоматически. Отфильтруйте `navData` по
ролям/правам пользователя перед передачей в `DashboardLayout` или создайте собственный
`Sidenav` с помощью `renderNavItem` и `useNavActive(pathname).isNestedActive`,
если вам нужны вложенные раскрывающиеся группы.

### Поведение {#behaviour}

- **Тип навигации** — `initialConfig.navigationMenuType` выбирает
  `'sidenav'` (по умолчанию), `'topnav'` или `'combo'` (оба). Режимы `sidenav` и
  `combo` отображают `Sidenav` + `MobileSidenav`; режимы `topnav` и `combo` отображают панель
  `Topnav`.
- **Варианты боковой панели** — `initialConfig.sidenavVariant` принимает значения `'default'`,
  `'mini'` или `'stacked'`; ширина берётся из `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). В версии `v0.4.43` режим `'stacked'` изменяет только ширину выдвижной панели
  (он не отображает двухколоночную вторичную панель).
- **Адаптивность** — на контрольной точке `layoutQuery` и выше отображается десктопная панель `Sidenav`,
  а основное содержимое сдвигается на ширину панели; ниже неё
  боковая панель превращается в выдвижное меню `MobileSidenav`, переключаемое встроенной
  кнопкой меню в шапке. `MobileSidenav` определяет контрольные точки через
  `useTheme()` (работая как с пользовательской темой, так и с темой MUI по умолчанию),
  закрывается с `transitionDuration: 0` (немедленно освобождая
  ловушку фокуса модального окна и блокировку прокрутки `body`), когда область просмотра расширяется до
  `layoutQuery` или включён `prefers-reduced-motion`, и закрывается обычным образом
  при смене маршрута на мобильных устройствах.
- **Сохранение свёрнутого состояния** — переключение свёрнутого состояния сохраняется в хранилище настроек
  под ключом `persistKey` (и восстанавливается при монтировании). Без
  `persistKey` состояние сворачивания хранится только в памяти.
- **Доступность** — отображает `SkipLink` на `#main-content`,
  ориентир `role="main"` и ARIA-метки для шапки и навигации.

### `DashboardContent` {#dashboardcontent}

Необязательная обёртка с отступами для содержимого внутри `<main>` дашборда
(удобна, когда вы не передаёте `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Проп | Тип | По умолчанию |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Плотность макета {#layout-density}

Плотность — это настройка в хранилище настроек Prism, а не проп макета;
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

`ComponentDensity` имеет тип `'compact' | 'standard' | 'comfortable'`. Таблицы,
списки и формы реагируют на него через токены отступов темы.

## Макеты аутентификации {#auth-layouts}

Существует три каркаса аутентификации. `AuthSplitLayout` и `AuthSimpleLayout` используют общую
шапку со ссылкой на справку (`showHelp`, `helpUrl`, `helpText`, `settingsButton`), тогда как
`AuthCenteredLayout` отображает только необязательный логотип в углу и карточку по центру.
Ни один из них не требует `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Форма в карточке по центру на лёгком градиенте — вариант по умолчанию для входа,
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

| Проп | Тип | По умолчанию |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Компаньон: `AuthCenteredContent` — автономная обёртка карточки
(`children`, `maxWidth = 420`, `sx`) для сборки собственного центрированного каркаса.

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

| Проп | Тип | По умолчанию |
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

Панель с иллюстрацией скрывается ниже контрольной точки `md`; после этого форма
занимает всю ширину. Компаньоны `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) и `AuthSplitContent`
(`children` / `maxWidth` / `sx`) позволяют собрать собственный разделённый макет.

### `<AuthSimpleLayout>` {#authsimplelayout}

Минималистичный каркас только с шапкой со ссылкой на справку — для страниц ошибок (404 /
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

| Проп | Тип | По умолчанию |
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
заполняет `<Container maxWidth={maxWidth}>`. Компаньон:
`SimpleCompactContent` (`children` / `sx`) для использования компактной обёртки отдельно.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` монтирует `LayoutProvider` за вас. Используйте его напрямую
только в том случае, если собираете собственный каркас в стиле дашборда из примитивов
и вам нужен доступ к конфигурации макета и состоянию навигации.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Проп | Тип | По умолчанию |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` хранит: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth` и `compactLayout`.

### Хуки {#hooks}

| Хук | Возвращаемое значение |
| ---- | ------- |
| `useLayoutContext()` | Полный контекст: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Выбрасывает ошибку вне `LayoutProvider`. |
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

## Базовые примитивы (пользовательские оболочки) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="ru" />

Если ни одна из готовых оболочек вам не подходит, соберите собственную из
базовых примитивов. Компонента `<CoreLayout>` не существует — корневым
контейнером выступает `LayoutSection`, слотовой шапкой служит `HeaderSection`,
а `MainSection` представляет собой элемент `<main>` с внутренними отступами.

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
| `sidebarSection` | `ReactNode` | При наличии отрисовывает flex-строку с боковой панелью и основной областью |
| `footerSection` | `ReactNode` | Отрисовывается в нижней части основной колонки |
| `children` | `ReactNode` | Основное содержимое |
| `cssVars` | `Record<string, string \| number>` | Переопределение CSS-переменных макета |
| `sx` | `SxProps<Theme>` | — |

`MainSection` принимает только `children` + `sx` (flex-колонка `<main>` с внутренними отступами).

### `HeaderSection` {#headersection}

Фиксированный (`sticky`) компонент `AppBar` на основе слотов с эффектом размытия и
тени при прокрутке. Используется внутри макетов панели управления, а также
разделённого и простого макетов аутентификации; может применяться самостоятельно.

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

Сопутствующий компонент `HeaderToolbar` (`children` / `sx`) представляет собой
чистую панель инструментов без обёртки `AppBar`.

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

## Совмещение макетов в одном приложении {#mixing-layouts-in-one-app}

Макеты — это просто обёртки для элементов маршрутов, а всё остальное берёт на себя react-router 7.
При использовании `AuthGuard` и `GuestGuard` из `@omnitron-dev/prism/auth` (или
`@omnitron-dev/prism/blocks`) передайте ваш хук `useAuth`; если вместо этого вы импортируете
связанные с контекстом гарды из `@omnitron-dev/netron-react/auth`, `useAuth`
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

(`ConsoleShell` — это обёртка `DashboardLayout`, показанная в начале
этой страницы; она отрисовывает `<Outlet />` для совпавших дочерних маршрутов.)

## Смотрите также {#see-also}

- [Блоки](./blocks.md) — составные компоненты, которые часто размещаются внутри макетов
- [Каталог компонентов](./components.md) — компоненты, используемые в пользовательских макетах
- [Тема](./theme.md) — токены плотности и отступов
