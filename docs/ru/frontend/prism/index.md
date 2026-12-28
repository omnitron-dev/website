---
sidebar_position: 1
id: "ru/frontend/prism/index"
slug: "/ru/docs/frontend/prism"
title: "Обзор"
description: "Дизайн-система для продакшен-фронтендов на React — MUI v9 + Prism."
locale: "ru"
canonicalId: "frontend/prism/index"
canonicalSha256: "8ed96ceaae45e0a8"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> — это дизайн-система. Готовые компоненты,
учитывающие тему оформления, и целые UI-блоки для создания
продакшен-фронтендов на React. Построена на базе **MUI v9** + **React 19**,
интегрирована с **react-hook-form + zod** и работает из коробки с **Vite /
Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Для React Server Components размещайте провайдеры и интерактивные компоненты Prism
на клиентской границе. Опубликованные UI-точки входа содержат директиву `"use client"`.
Для HTTP-запросов на стороне сервера импортируйте `@omnitron-dev/prism/http` напрямую.

:::tip{title="Идиомы React 19 + MUI v9"}
Prism использует актуальные паттерны из обоих проектов:

- **Без `forwardRef`** — React 19 передаёт `ref` напрямую через
  пропсы, поэтому каждый компонент принимает `ref` как обычный проп.
- **API `slotProps`** — замена в v9 устаревших семейств пропсов
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Единый `<Grid>` с `size={{ xs, sm, md }}`** — сокращённая запись
  `<Grid item xs={...}>` из v1 удалена.
- **Классы позиционирования для сгруппированных элементов управления** —
  `ToggleButtonGroup` и `ButtonGroup` помечают дочерние элементы классами
  `firstButton` / `middleButton` / `lastButton`; переопределения темы
  обращаются к этим классам вместо устаревшего селектора соседних
  элементов `:not(:first-of-type)`.

Шпаргалку по миграции на стороне приложения см. в разделах
[Компоненты → Refs (React 19)](./components.md#refs-react-19) и
[Компоненты → Пропсы слотов MUI v9](./components.md#mui-v9-slot-props).
:::

## Три уровня API {#three-layers-of-api}

```mermaid
flowchart LR
  Blocks[Blocks<br/>full-page composites]
  Layouts[Layouts<br/>shell + slots]
  Components[Components<br/>composable widgets]
  Core[Core primitives<br/>theme, providers, types]

  Blocks --> Layouts
  Blocks --> Components
  Layouts --> Components
  Components --> Core
  Layouts --> Core
```

Выберите уровень, который подходит под вашу задачу:

- [**Блоки**](./blocks.md) — скопируйте `<DashboardBlock>`, заполните
  слоты и получите готовый экран.
- [**Макеты**](./layouts.md) — управляйте маршрутизацией самостоятельно;
  используйте `<DashboardLayout>` в качестве каркаса приложения.
- [**Компоненты**](./components.md) — собирайте интерфейс из `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Тема**](./theme.md) — палитра, типографика, тени,
  плотность, тёмный режим.
- [**Формы**](./forms.md) — формы на основе схем с `<Field>` +
  `SchemaProvider`.
- [**Каталог хуков**](./hooks-catalog.md) — все 55 React-хуков.
- [**Карты**](./maps.md) — автономная карта MapLibre, маркеры,
  выбор точки и слой покрытия.

## Экспорты подпутей {#subpath-exports}

Публичные подпути — это явно объявленные экспорты пакета с соответствующими
декларациями JavaScript и TypeScript. Например, доступны `./components/card`,
`./components/table`, `./components/tabs`, `./components/chart` и `./components/map`.
Наличие каталога в исходниках само по себе не создаёт публичный путь импорта;
подстановочных (wildcard) экспортов компонентов нет.

Именованный импорт из корня пакета или `./components` отбрасывает неиспользуемые
модули компонентов. Импорт `Card` не тянет за собой редактор, карты или движки
графиков. Выбирайте публичный подпуть, когда это делает границу ленивой загрузки
маршрута более явной. Редакторы, карты, исследовательские документы и палитры
эмодзи должны загружаться только вместе с маршрутами, которые их используют.

Для компонентов, которым требуется CSS, явно импортируйте документированные точки
входа `styles.css`; эти стили сохраняют побочные эффекты и не удаляются при
продакшен-оптимизации, тогда как опубликованные декларации `.d.ts` очищаются от
внутренних побочных импортов CSS и сохраняют расширение типов стора Immer для
Zustand. Регистрация локалей календаря остаётся привязанной к своему компоненту.
CI собирает тестовые приложения из реального архива пакета и проверяет как удаление
неиспользуемых зависимостей, так и сохранность зависимостей календаря, карт и таблиц
стилей. Запустите `pnpm check:packages` после сборки рабочего пространства, чтобы
повторить эту проверку. Итоговые чанки приложения измеряйте отдельно: их размер
зависит от выбранных компонентов, peer-зависимостей и границ маршрутов.


| Подпуть | Что экспортирует |
| ------- | ---------------- |
| `@omnitron-dev/prism` | Именованные импорты по всему публичному API; неиспользуемые модули отбрасываются |
| `@omnitron-dev/prism/ui` | Отобранные примитивы MUI v9, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar`, а также `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, палитра, типографика, тени, пресеты, утилиты работы с цветом |
| `@omnitron-dev/prism/identity` | Общие переопределения брендовой темы Omnitron (`omnitronTheme`), токены и `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` и более 45 семантических иконок |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, комбинаторы провайдеров (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA-хелперы (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Именованные импорты из каталога компонентов (плюс 30 отдельных подпутей компонентов в `/components/*` — см. [Каталог компонентов](./components.md#opt-in-component-imports) — и подпути `styles.css` с побочными эффектами для `chart`, `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination` |
| `@omnitron-dev/prism/components/map` | Карта MapLibre, маркеры, слои (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) и поиск мест |
| `@omnitron-dev/prism/components/editor` | Только `<Editor>` в виде отдельного чанка |
| `@omnitron-dev/prism/components/emoji-picker` | Только `<EmojiPicker>` — набор данных весит ~80 КБ в gzip |
| `@omnitron-dev/prism/forms` | Хелперы форм на основе схем (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Все 55 React-хуков |
| `@omnitron-dev/prism/state` | Фабрика сторов на базе Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Провайдер и элементы управления для симуляции нарушений зрения |
| `@omnitron-dev/prism/netron` | Унифицированный Netron RPC, типы ограниченных чтений (`QueryCapacityError`, `QueryLimits`), гарды авторизации, UI-компоненты состояния подключения (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), транспорты токенов и хуки |
| `@omnitron-dev/prism/http` | Хелперы HTTP-запросов (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | CLI-хелперы (используются бинарником `prism`) |

Tree-shaking работает для каждого подпути — импортируйте минимально
необходимую вашему сборщику область.

## Минимальное подключение {#minimum-wiring}

<PrismExample example="tabs" hydrate="visible" locale="ru" />

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';

function App() {
  return (
    <PrismProvider
      defaultSettings={{ mode: 'dark', preset: 'midnight', primaryColor: '#7c4dff' }}
    >
      <Outlet />
    </PrismProvider>
  );
}
```

`<PrismProvider>` создаёт тему самостоятельно — вам не нужно вызывать
`createPrismTheme()` и передавать результат внутрь, да и пропа `theme` у
провайдера нет. Он читает стор настроек (персистентный, поэтому выбор
пользователя сохраняется после перезагрузки страницы), подставляет
`defaultSettings` для всех незаданных параметров, разрешает `mode: 'system'`
на основе настроек ОС и вызывает `createPrismTheme()` с полученной
конфигурацией. Консоль Omnitron передаёт `mode`, `preset` и `direction`
через этот интерфейс настроек.

`defaultSettings` принимает `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` и
`navLayout`. Для точечной настройки на уровне MUI используйте
`themeOverrides`, который объединяется со сгенерированной темой; `config`
хранит конфигурацию, не относящуюся к теме. `createPrismTheme()`
экспортируется для сборки темы вне провайдера (например, для изолированного
дерева MUI или снапшот-теста), а не для передачи темы обратно в провайдер.

Помимо темы, провайдер настраивает `CacheProvider` от Emotion,
`ThemeProvider` от MUI, `PrismContext`, `LocalizationProvider` для dayjs
(`dateAdapterLocale`, `dateLocaleText`), глобальные стили фильтров зрения и
`CssBaseline`. Он **не** монтирует `<SnackbarProvider>` и
`<PrismIconProvider>` — монтируйте `<SnackbarProvider>` явно, если вызываете
`useSnackbar()`, и `<PrismIconProvider>`, если переопределяете семейство
семантических иконок.

Для более сложных приложений используйте `<ProviderStack>` (или `composeProviders`,
`createProviderStack`, `conditionalProvider`, `filterProviders`,
`withProviderProps` из `@omnitron-dev/prism/core`), чтобы аккуратно выстраивать
вложенные слои из множества провайдеров:

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
    [RouterProvider,       { router }],
  ]}
>
  <Outlet />
</ProviderStack>
```

## Управление состоянием — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism поставляется с фабриками сторов на базе Zustand (со встроенными
Immer, DevTools и опциональным сохранением в localStorage). Используйте
`createPrismStore` для обычного состояния и `createPersistedStore`
для персистентного состояния с поддержкой версионированных миграций:

```tsx
import { createPrismStore } from '@omnitron-dev/prism/state';

interface UIState {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
}

// Immer middleware is enabled — mutate `state` directly in `set`.
export const useUIStore = createPrismStore<UIState, Pick<UIState, 'sidebarOpen'>>((set) => ({
  sidebarOpen:   true,
  toggleSidebar: () => set((s) => { s.sidebarOpen = !s.sidebarOpen; }),
}), {
  name:    'ui-store',
  persist: { partialize: (s) => ({ sidebarOpen: s.sidebarOpen }) },
});
```

Для сохранения пользовательских настроек с миграциями передайте `version`
и колбэк `migrate` в опции персистентности:

```tsx
import { createPersistedStore } from '@omnitron-dev/prism/state';

export const useSettings = createPersistedStore<SettingsState>(
  (set) => ({ /* … */ }),
  'settings',                       // store name (positional)
  {
    version: 2,
    migrate: (persisted, version) => {
      // version-aware migration
      return persisted as SettingsState;
    },
  },
);
```

Когда вы увеличиваете `version`, сохранённое состояние предыдущих версий
проходит через `migrate` перед применением. (См. также хелперы
версионированных настроек в `@omnitron-dev/prism/state`.)

## Доступность {#accessibility}

`@omnitron-dev/prism/accessibility` экспортирует инструменты симуляции нарушений
зрения: `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` и
`getVisionModeStyles`. См. [Доступность](./accessibility.md) для ознакомления
с полным API и процессом проверки на уровне приложения.

## Интеграция с Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Готовые привязки аутентификации и UI для приложений, взаимодействующих с
бэкендом Titan через Netron:

```tsx
import { NetronProvider, createNetronClient }
  from '@omnitron-dev/prism/netron';

const client = createNetronClient({ transport: 'http', url: '/api' });

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

Для конфигураций с несколькими бэкендами:

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl: '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
    realtime:{ path: '/api/realtime' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

Точка входа `@omnitron-dev/prism/netron` также реэкспортирует UI-компоненты
состояния подключения и авторизации (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), клиентские транспорты токенов (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), middleware для обработки ошибок авторизации (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`) и все хуки `@omnitron-dev/netron-react` — полный
справочник хуков см. в [netron/react](../netron/react.md).

## CLI — бинарник `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI использует шаблоны из `templates/` (поставляются вместе с
пакетом), а также схему из `registry.json` для получения метаданных
о доступных компонентах.

## Лучшие практики {#best-practices}

- **Выбирайте минимально достаточный уровень.** Использование [`<DashboardBlock>`](./blocks.md)
  быстрее, чем сборка экрана из 12 отдельных компонентов, но ограничивает
  вас его API пропсов. Переходите на [`<DashboardLayout>`](./layouts.md)
  + компоненты, когда требуется гибкость.
- **Один `<PrismProvider>` на приложение.** Несколько провайдеров создают
  конфликтующие контексты темы и дублируют правила `CssBaseline`.
- **Используйте объявленные точки входа.** Сверяйтесь со [справочником API](../../reference/api-index.mdx);
  произвольные пути к отдельным компонентам не публикуются.
- **Используйте формы на основе схем.** [`<Field>` +
  `SchemaProvider`](./forms.md) обеспечивают единообразный UX без
  шаблонного кода для каждого поля.
- **Выводите ошибки форм встроенно через `<FormAlert>`**; всплывающие
  уведомления (`<Snackbar>`) оставьте для кратковременных фоновых событий.
- **Предпочитайте `createPrismStore` / `createPersistedStore` чистому
  Zustand** для любого сохраняемого состояния — хелперы версионированных
  настроек берут миграции на себя.

### Дополнительные руководства {#further-guides}

- [Состояние и персистентность](./state.md) — сторы, гидратация и миграции.
- [HTTP-клиент](./http.md) — REST-запросы, отмена и перехватчики.
- [CLI компонентов](./cli.md) — копирование и поддержка исходного кода компонентов локально.
- [Справочник API](../../reference/api-index.mdx) — все объявленные публичные экспорты.

## См. также {#see-also}

- [Каталог компонентов](./components.md) — более 50 виджетов с
  пропсами и примерами
- [Блоки](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Макеты](./layouts.md) — три каркаса приложений
- [Тема](./theme.md) — палитра, типографика, тёмный режим
- [Формы](./forms.md) — паттерны форм на основе схем
- [Каталог хуков](./hooks-catalog.md) — React-хуки
- [netron-browser](../netron/browser.md) — RPC-клиент
- [netron-react](../netron/react.md) — React-хуки для RPC
- [Обзор фронтенда](../overview.md) — общая картина трёх пакетов
