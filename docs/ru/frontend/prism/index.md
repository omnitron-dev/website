---
sidebar_position: 1
id: "ru/frontend/prism/index"
slug: "/ru/docs/frontend/prism"
title: "Обзор"
description: "Дизайн-система для промышленных React-фронтендов — MUI v9 + Prism."
locale: "ru"
canonicalId: "frontend/prism/index"
canonicalSha256: "86229af82884b8ea"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> — это дизайн-система. Готовые компоненты,
учитывающие настройки темы, и целые UI-блоки для создания промышленных
React-фронтендов — построены на базе **MUI v9** + **React 19**,
интегрированы с **react-hook-form + zod** и готовы к работе с **Vite /
Next / Remix** из коробки.

```bash
pnpm add @omnitron-dev/prism
```

При использовании React Server Components размещайте провайдеры и интерактивные
компоненты Prism на границе с клиентским кодом. Опубликованные UI-точки входа
содержат директиву `"use client"`. К серверно-нейтральным точкам входа без
`"use client"` (и без рантайм-зависимостей от React или MUI) относятся
`@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor` и
`@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Идиомы React 19 + MUI v9"}
Prism использует новейшие паттерны обоих базовых фреймворков:

- **Без `forwardRef`** — React 19 передаёт `ref` напрямую через пропсы,
  поэтому каждый компонент принимает `ref` как обычный проп.
- **API `slotProps`** — замена в v9 для устаревших семейств пропсов
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Единый `<Grid>` с `size={{ xs, sm, md }}`** — сокращённая запись
  `<Grid item xs={...}>` из v1 больше не используется.
- **Классы позиционирования для сгруппированных элементов управления** —
  `ToggleButtonGroup` и `ButtonGroup` помечают дочерние элементы классами
  `firstButton` / `middleButton` / `lastButton`; переопределения темы
  нацеливаются на эти классы вместо устаревшего селектора соседних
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

Выберите уровень, соответствующий вашим задачам:

- [**Блоки**](./blocks.md) — скопируйте `<DashboardBlock>`, заполните
  слоты и выпустите готовый экран.
- [**Макеты**](./layouts.md) — управляйте маршрутизацией самостоятельно;
  используйте `<DashboardLayout>` для каркаса.
- [**Компоненты**](./components.md) — собирайте интерфейс из `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Тема**](./theme.md) — палитра, типографика, тени, плотность, тёмный
  режим.
- [**Формы**](./forms.md) — формы на основе схем с `<Field>` +
  `SchemaProvider`.
- [**Каталог хуков**](./hooks-catalog.md) — все 55 React-хуков.
- [**Карты**](./maps.md) — self-hosted карта MapLibre, маркеры, выбор
  точки и слой покрытия.

## Экспорты подпутей {#subpath-exports}

Публичные подпути представляют собой явные экспорты пакета с соответствующими
объявлениями JavaScript и TypeScript. Например, доступны `./components/card`,
`./components/table`, `./components/tabs`, `./components/chart` и
`./components/map`. Наличие каталога исходного кода само по себе не создаёт
публичный путь импорта; экспортов компонентов по маске (wildcard) нет.

Именованные импорты из корня или `./components` отбрасывают неиспользуемые
модули компонентов. Импорт `Card` не тянет за собой редактор, карты или
движки графиков. Выбирайте публичный подпуть, когда это делает границу
ленивой загрузки маршрута более явной. Редакторы, карты, исследовательские
документы и палитры эмодзи должны загружаться только вместе с маршрутами,
которые их используют.

Явно импортируйте документированные точки входа `styles.css` для компонентов,
которым нужен CSS; эти стили сохраняют побочные эффекты и не удаляются при
продакшен-оптимизации, тогда как опубликованные объявления `.d.ts` очищают
внутренние импорты CSS с побочными эффектами и сохраняют расширение типов
хранилища Immer в Zustand. Регистрация локалей календаря остаётся привязанной
к его компоненту. CI собирает приложения-потребители из реального архива пакета
и проверяет как удаление неиспользуемых зависимостей, так и сохранение
зависимостей календаря, карт и таблиц стилей. Запустите `pnpm check:packages`
после сборки рабочей области (или `pnpm -F @omnitron-dev/prism run test:dist`,
чтобы напрямую проверить собранные точки входа, статические импорты и бюджеты
размера в байтах). Измеряйте итоговые чанки приложения отдельно: их размер
зависит от выбранных компонентов, peer-зависимостей и границ маршрутов.


| Подпуть | Что экспортирует |
| ------- | --------------- |
| `@omnitron-dev/prism` | Именованные импорты по всему публичному API; неиспользуемые модули отбрасываются |
| `@omnitron-dev/prism/ui` | Отобранные примитивы MUI v9 (118 экспортов, с обёртками `Select` и `TextField`, сбрасывающими фокус), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar`, а также `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, палитра, типографика, тени, пресеты, утилиты для работы с цветом, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Общие переопределения фирменной темы Omnitron (`omnitronTheme`), токены и `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` и более 45 семантических иконок |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (принимает `muiLocale`), `<ProviderStack>`, комбинаторы провайдеров (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA-хелперы (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | Фиксированный LTR `<PrismProvider>`, `<PrismThemeScript>`, `createPrismSsrThemeScope` и `usePrismContext` без включения `stylis-plugin-rtl` в бандл |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | Независимые от маршрутизатора защитники маршрутов и хелперы прав доступа (`AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender`) |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Именованные импорты из каталога компонентов (плюс 38 подпутей для отдельных компонентов в `/components/*` — см. [Каталог компонентов](./components.md#opt-in-component-imports) — и 5 подпутей `styles.css` с побочными эффектами для `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` без бандлов выбора даты/времени или редактора |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Карта MapLibre (лениво загружается вместе с PMTiles при монтировании), маркеры, слои (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) и поиск мест |
| `@omnitron-dev/prism/components/editor` | `<Editor>` с блоками кода с подсветкой синтаксиса в виде отдельного чанка |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` с обычными редактируемыми блоками кода — без грамматик lowlight и выбора языка |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` только для чтения и `registerTipTapNode` без зависимостей редактора |
| `@omnitron-dev/prism/components/markdown-view` | Санитизированный рендерер Markdown + HTML `<MarkdownView>` без грамматик подсветки синтаксиса |
| `@omnitron-dev/prism/components/emoji` | Рендерер глифов `<Emoji>` без каталога поиска палитры эмодзи |
| `@omnitron-dev/prism/components/emoji-picker` | Только `<EmojiPicker>` — набор данных занимает ~80 кБ в gzip |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | Облегчённая точка входа `<AdminDataTable>` (`< 26 KB`, без `FilterToolbar`, `TextField`/`Select` и валидации профиля иконок) |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Автономный индикатор статуса `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | Серверно-нейтральный `createUpdateMonitor` (без `"use client"`, React и MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Серверно-нейтральные утилиты форматирования десятичных чисел и сумм монет (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Хелперы форм на основе схем (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Все 55 React-хуков |
| `@omnitron-dev/prism/state` | Фабрика хранилищ на базе Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Провайдер и элементы управления симуляции нарушений зрения |
| `@omnitron-dev/prism/netron` | Унифицированный Netron RPC, типы ограниченных чтений (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, защитники авторизации, UI состояния подключения (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), транспорты токенов и хуки |
| `@omnitron-dev/prism/http` | Серверно-нейтральные хелперы HTTP-клиента (`createHttpClient`, `http`; плюс тип `HttpClient`) |
| `@omnitron-dev/prism/cli` | Хелперы CLI (используются бинарником `prism`) |

Tree-shaking работает для каждого подпути — импортируйте минимальную область,
необходимую вашему сборщику.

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

`<PrismProvider>` собирает тему самостоятельно — вам не нужно вызывать
`createPrismTheme()` и передавать результат вручную, да и пропа `theme` у него
нет. Он считывает хранилище настроек (сохраняемое между сессиями, чтобы выбор
пользователя сохранялся после перезагрузки), подставляет значения из
`defaultSettings` для всего незаданного, разрешает `mode: 'system'` с учётом
настроек ОС и вызывает `createPrismTheme()` с полученным результатом. Консоль
Omnitron передаёт `mode`, `preset` и `direction` через этот интерфейс настроек.

`defaultSettings` принимает `mode`, `preset`, `direction`, `primaryColor`,
`contrast`, `fontSize`, `fontFamily` и `navLayout`. Для точечной настройки на
уровне MUI используйте `themeOverrides`, который объединяется со сгенерированной
темой; `config` содержит конфигурацию, не относящуюся к теме. Функция
`createPrismTheme()` экспортируется для создания темы вне провайдера
(автономное дерево MUI, snapshot-тест), а не для передачи её обратно внутрь.

Помимо темы, провайдер настраивает `CacheProvider` из Emotion, `ThemeProvider`
из MUI, `PrismContext`, `LocalizationProvider` для dayjs (`dateAdapterLocale`,
`dateLocaleText`), глобальные стили фильтров зрения и `CssBaseline`. Он **не**
монтирует `<SnackbarProvider>` или `<PrismIconProvider>` — монтируйте
`<SnackbarProvider>` явно при вызове `useSnackbar()`, а `<PrismIconProvider>` —
при переопределении семейства семантических иконок.

Для более сложных приложений используйте `<ProviderStack>` (или
`composeProviders`, `createProviderStack`, `conditionalProvider`,
`filterProviders`, `withProviderProps` из `@omnitron-dev/prism/core`), чтобы
аккуратно объединять несколько провайдеров в слои:

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
  ]}
>
  <RouterProvider router={router} />
</ProviderStack>
```

## Управление состоянием — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism поставляет фабрики хранилищ на базе Zustand (со встроенными Immer +
DevTools + опциональным сохранением в `localStorage`). Используйте
`createPrismStore` для обычного состояния и `createPersistedStore` для
персистентного состояния с поддержкой миграций между версиями:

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

Для персистентных настроек с миграциями передайте `version` и колбэк `migrate`
через параметры сохранения:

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

При увеличении `version` сохранённое состояние от предыдущих версий проходит
через `migrate` перед применением. (См. также хелперы версионируемых настроек
в `@omnitron-dev/prism/state`.)

## Доступность {#accessibility}

`@omnitron-dev/prism/accessibility` экспортирует симуляцию нарушений зрения
через `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` и
`getVisionModeStyles`. Подробное описание поверхности API и сценарий проверки на
уровне приложения см. в разделе [Доступность](./accessibility.md).

## Интеграция с Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Готовые привязки аутентификации и пользовательского интерфейса для приложений,
взаимодействующих с бэкендом Titan через Netron:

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
`GuestGuard`, `Show`, `Hide`), клиентские транспорты токенов
(`BearerClientTokenTransport`, `CookieClientTokenTransport`,
`HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`),
middleware для обработки ошибок аутентификации (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`) и React-хуки `useNetron*` (`useNetronQuery`,
`useNetronSensitiveQuery` с `SensitiveQueryOptions`, `useNetronInfiniteQuery`,
`useNetronMutation`, `useNetronSubscription`, `useNetronService`,
`createNetronServiceHook` — импортируйте `useQueries`, `LocalTokenStorage` и
`MemoryTokenStorage` напрямую из `@omnitron-dev/netron-react` или
`@omnitron-dev/netron-browser`). Полный справочник по хукам смотрите в разделе
[netron/react](../netron/react.md).

## CLI — исполняемый файл `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI использует шаблоны из каталога `templates/` (поставляется вместе с пакетом),
а также схему в файле `registry.json` для метаданных доступных компонентов.

## Лучшие практики {#best-practices}

- **Выбирайте минимально необходимый уровень.** Использование
  [`<DashboardBlock>`](./blocks.md) быстрее, чем сборка из 12 компонентов, но
  ограничивает вас API его пропсов. Переходите на
  [`<DashboardLayout>`](./layouts.md) в сочетании с отдельными компонентами,
  когда нужна гибкость.
- **Один `<PrismProvider>` на приложение.** Несколько провайдеров создают
  конфликтующие контексты темы и дублируют правила `CssBaseline`.
- **Используйте объявленные точки входа.** Обратитесь к
  [индексу API](../../reference/api-index.mdx): произвольные пути к отдельным
  компонентам не публикуются.
- **Используйте формы на основе схем.** Связка
  [`<Field>` + `SchemaProvider`](./forms.md) обеспечивает единообразный UX без
  шаблонного кода для каждого поля.
- **Отображайте ошибки форм встроенным образом с помощью `<FormAlert>`**;
  используйте всплывающие уведомления (`<Snackbar>`) только для кратковременных
  фоновых событий.
- **Используйте `createPrismStore` / `createPersistedStore` вместо «чистого»
  Zustand** для любого сохраняемого состояния — вспомогательные функции
  версионированных настроек берут на себя миграции.

### Дополнительные руководства {#further-guides}

- [Состояние и персистентность](./state.md) — хранилища, гидратация и миграции.
- [HTTP-клиент](./http.md) — REST-запросы, отмена запросов и перехватчики.
- [CLI компонентов](./cli.md) — копирование и поддержка локальных исходников
  компонентов.
- [Индекс API](../../reference/api-index.mdx) — все объявленные публичные
  экспорты.

## Смотрите также {#see-also}

- [Каталог компонентов](./components.md) — более 50 виджетов с описанием пропсов
  и примерами
- [Блоки](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Макеты](./layouts.md) — три каркаса приложений
- [Тема](./theme.md) — палитра, типографика, тёмная тема
- [Формы](./forms.md) — паттерны форм с поддержкой схем
- [Каталог хуков](./hooks-catalog.md) — React-хуки
- [netron-browser](../netron/browser.md) — RPC-клиент
- [netron-react](../netron/react.md) — React-хуки для RPC
- [Обзор фронтенда](../overview.md) — общая картина трёх пакетов
