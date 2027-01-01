---
sidebar_position: 1
id: "ru/frontend/prism/index"
slug: "/ru/docs/frontend/prism"
title: "Обзор"
description: "Дизайн-система для продакшен-фронтендов на React — MUI v9 + Prism."
locale: "ru"
canonicalId: "frontend/prism/index"
canonicalSha256: "beaba08a677f4527"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> — это дизайн-система: готовые компоненты с поддержкой тем и целые UI-блоки для создания продакшен-фронтендов на React. Построена на базе **MUI v9** + **React 19**, интегрирована с **react-hook-form + zod** и готова к работе с **Vite / Next / Remix** из коробки.

```bash
pnpm add @omnitron-dev/prism
```

При использовании React Server Components размещайте провайдеры и интерактивные компоненты Prism на границе клиентского кода. Опубликованные точки входа UI содержат директиву `"use client"`. К серверно-нейтральным точкам входа без `"use client"` (и без рантайм-зависимостей от React или MUI) относятся `@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor` и `@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Идиомы React 19 + MUI v9"}
Prism использует актуальные паттерны из обеих библиотек:

- **Без `forwardRef`** — React 19 передаёт `ref` напрямую через пропсы, поэтому каждый компонент принимает `ref` как обычный проп.
- **API `slotProps`** — замена в v9 для устаревших семейств пропсов `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}`.
- **Единый `<Grid>` с `size={{ xs, sm, md }}`** — сокращение `<Grid item xs={...}>` из v1 удалено.
- **Позиционные классы для сгруппированных элементов управления** — `ToggleButtonGroup` и `ButtonGroup` помечают дочерние элементы классами `firstButton` / `middleButton` / `lastButton`; переопределения темы нацелены на эти классы вместо устаревшего селектора соседних элементов `:not(:first-of-type)`.

См. [Компоненты → Refs (React 19)](./components.md#refs-react-19) и [Компоненты → Пропсы слотов MUI v9](./components.md#mui-v9-slot-props), чтобы ознакомиться со шпаргалкой по миграции на стороне приложения.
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

Выберите уровень, подходящий для вашей задачи:

- [**Блоки**](./blocks.md) — скопируйте `<DashboardBlock>`, заполните слоты и выпустите готовый экран.
- [**Макеты**](./layouts.md) — управляйте маршрутизацией самостоятельно и используйте `<DashboardLayout>` как каркас.
- [**Компоненты**](./components.md) — собирайте интерфейс из `<Card>` / `<Table>` / `<Drawer>`.
- [**Тема**](./theme.md) — палитра, типографика, тени, плотность, тёмная тема.
- [**Формы**](./forms.md) — формы на основе схем с `<Field>` + `SchemaProvider`.
- [**Каталог хуков**](./hooks-catalog.md) — все 55 React-хуков.
- [**Карты**](./maps.md) — автономная карта MapLibre, маркеры, выбор точки и слой покрытия.

## Экспорты подпутей {#subpath-exports}

Публичные подпути — это явные экспорты пакета с соответствующими объявлениями JavaScript и TypeScript. Например, доступны `./components/card`, `./components/table`, `./components/tabs`, `./components/chart` и `./components/map`. Наличие каталога в исходниках само по себе не создаёт публичный путь импорта; шаблонного экспорта компонентов (wildcard) нет.

Именованные импорты из корня пакета или из `./components` отбрасывают неиспользуемые модули компонентов. Импорт `Card` не тянет за собой редактор, карты или движки графиков. Выбирайте публичный подпуть, когда это делает границу ленивой загрузки маршрута более явной. Редакторы, карты, аналитические документы и палитры эмодзи должны загружаться вместе с использующими их маршрутами.

Для компонентов, которым требуется CSS, явно импортируйте документированные файлы `styles.css`; эти стили сохраняют побочные эффекты и не удаляются при продакшен-оптимизации, тогда как опубликованные объявления `.d.ts` очищаются от внутренних импортов CSS с побочными эффектами, но сохраняют расширение типов хранилища Immer для Zustand. Регистрация локалей календаря остаётся привязанной к своему компоненту. CI собирает тестовые приложения из реального архива пакета и проверяет как удаление неиспользуемых зависимостей, так и сохранность зависимостей календаря, карт и таблиц стилей. Запустите `pnpm check:packages` после сборки рабочего пространства (или `pnpm -F @omnitron-dev/prism run test:dist`, чтобы напрямую проверить собранные точки входа, статические импорты и бюджеты по размеру в байтах). Итоговые чанки приложения измеряйте отдельно: их размер зависит от выбранных компонентов, peer-зависимостей и границ маршрутов.


| Подпуть | Что экспортирует |
| ------- | ---------------- |
| `@omnitron-dev/prism` | Именованные импорты из публичного API; неиспользуемые модули отбрасываются |
| `@omnitron-dev/prism/ui` | Отобранные примитивы MUI v9 (118 экспортов), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar`, а также `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, палитра, типографика, тени, пресеты, утилиты для работы с цветом, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Общие переопределения фирменной темы Omnitron (`omnitronTheme`), токены и `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` и более 45 семантических иконок |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (принимает `muiLocale`), `<ProviderStack>`, комбинаторы провайдеров (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA-хелперы (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | Фиксированный LTR `<PrismProvider>`, `<PrismThemeScript>`, `createPrismSsrThemeScope` и `usePrismContext` без включения `stylis-plugin-rtl` в бандл |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | Автономные экраны аутентификации (`AuthView`, `LoginView`, `RegisterView`, `ForgotPasswordView`, `ResetPasswordView`) |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Именованные импорты из каталога компонентов (а также 38 подпутей для отдельных компонентов в `/components/*` — см. [Каталог компонентов](./components.md#opt-in-component-imports) — и 5 подпутей `styles.css` с побочными эффектами для `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` без пикеров даты/времени и бандлов редактора |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Карта MapLibre (лениво загружается вместе с PMTiles при монтировании), маркеры, слои (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) и поиск мест |
| `@omnitron-dev/prism/components/editor` | `<Editor>` с блоками кода с подсветкой синтаксиса в виде отдельного чанка |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` с простыми редактируемыми блоками кода — без грамматик lowlight и выбора языка |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` только для чтения и `registerTipTapNode` без зависимостей редактора |
| `@omnitron-dev/prism/components/markdown-view` | Санитизированный рендерер Markdown + HTML `<MarkdownView>` без грамматик подсветки синтаксиса |
| `@omnitron-dev/prism/components/emoji` | Рендерер глифов `<Emoji>` без поискового каталога палитры эмодзи |
| `@omnitron-dev/prism/components/emoji-picker` | Только `<EmojiPicker>` — размер набора данных составляет ~80 КБ в gzip |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` без полной панели фильтров и barrel-файла иконок |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Автономный статусный бейдж `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | Серверно-нейтральный `createUpdateMonitor` (без `"use client"`, без React и MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Серверно-нейтральные утилиты форматирования десятичных чисел и сумм криптовалют (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Хелперы для форм на основе схем (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Все 55 React-хуков |
| `@omnitron-dev/prism/state` | Фабрика хранилищ на базе Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Провайдер и элементы управления для симуляции нарушений зрения |
| `@omnitron-dev/prism/netron` | Единый Netron RPC, типы ограниченных запросов чтения (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, гарды аутентификации, UI-компоненты состояния подключения (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), транспорты токенов и хуки |
| `@omnitron-dev/prism/http` | Серверно-нейтральные хелперы HTTP-запросов (`createHttpClient`, `http`; а также тип `HttpClient`) |
| `@omnitron-dev/prism/cli` | CLI-хелперы (используются бинарником `prism`) |

Tree-shaking работает для каждого подпути — импортируйте минимально необходимую вашему сборщику область.

## Минимальная настройка {#minimum-wiring}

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

`<PrismProvider>` создаёт тему самостоятельно — вам не нужно вызывать `createPrismTheme()` и передавать её вручную, и у провайдера нет пропа `theme`. Он считывает хранилище настроек (сохраняемое локально, поэтому выбор пользователя сохраняется после перезагрузки страницы), подставляет значения из `defaultSettings` для всего неуказанного, сопоставляет `mode: 'system'` с настройками ОС и вызывает `createPrismTheme()` с полученным результатом. Консоль Omnitron передаёт `mode`, `preset` и `direction` через этот интерфейс настроек.

`defaultSettings` принимает `mode`, `preset`, `direction`, `primaryColor`, `contrast`, `fontSize`, `fontFamily` и `navLayout`. Для точечной настройки на уровне MUI используйте `themeOverrides`, который объединяется со сгенерированной темой; `config` содержит конфигурацию, не относящуюся к теме. Функция `createPrismTheme()` экспортируется для сборки темы вне провайдера (например, для отдельного дерева MUI или снэпшот-теста), а не для передачи темы обратно внутрь.

Помимо темы, провайдер настраивает `CacheProvider` из Emotion, `ThemeProvider` из MUI, `PrismContext`, `LocalizationProvider` для dayjs (`dateAdapterLocale`, `dateLocaleText`), глобальные стили фильтров зрения и `CssBaseline`. Он **не** монтирует `<SnackbarProvider>` и `<PrismIconProvider>` — монтируйте `<SnackbarProvider>` явно, если вызываете `useSnackbar()`, и `<PrismIconProvider>`, если переопределяете семейство семантических иконок.

Для более сложных приложений используйте `<ProviderStack>` (или `composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps` из `@omnitron-dev/prism/core`), чтобы аккуратно выстроить иерархию нескольких провайдеров:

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

Prism включает фабрики хранилищ на базе Zustand (со встроенными Immer, DevTools и опциональным сохранением в `localStorage`). Используйте `createPrismStore` для обычного состояния и `createPersistedStore` для сохраняемого состояния с поддержкой версионированных миграций:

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

Для сохраняемых настроек с миграциями передайте `version` и коллбэк `migrate` в опциях сохранения:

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

При увеличении `version` сохранённое состояние от предыдущих версий проходит через `migrate` перед применением. (См. также хелперы версионированных настроек в `@omnitron-dev/prism/state`.)

## Доступность {#accessibility}

`@omnitron-dev/prism/accessibility` экспортирует средства симуляции нарушений зрения через `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` и `getVisionModeStyles`. Подробное описание API и процесс проверки на уровне приложения см. в разделе [Доступность](./accessibility.md).

## Интеграция с Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Готовые привязки аутентификации и пользовательского интерфейса для приложений, взаимодействующих с бэкендом Titan через Netron:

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

Точка входа `@omnitron-dev/prism/netron` также реэкспортирует UI-компоненты состояния подключения и авторизации (`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`, `MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`), клиентские транспорты токенов (`BearerClientTokenTransport`, `CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`), middleware для обработки ошибок аутентификации (`createAuthErrorMiddleware`, `createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`, `createCsrfMiddleware`) и React-хуки `useNetron*` (`useNetronQuery`, `useNetronSensitiveQuery` с `SensitiveQueryOptions`, `useNetronInfiniteQuery`, `useNetronMutation`, `useNetronSubscription`, `useNetronService`, `createNetronServiceHook` — импортируйте `useQueries`, `LocalTokenStorage` и `MemoryTokenStorage` напрямую из `@omnitron-dev/netron-react` или `@omnitron-dev/netron-browser`). Полный справочник по хукам приведён в [netron/react](../netron/react.md).

## CLI — исполняемый файл `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI использует шаблоны из каталога `templates/` (поставляемого вместе с пакетом), а также схему из `registry.json` для получения метаданных доступных компонентов.

## Лучшие практики {#best-practices}

- **Выбирайте минимально достаточный слой.** [`<DashboardBlock>`](./blocks.md) позволяет собрать интерфейс быстрее, чем композиция из 12 отдельных компонентов, но ограничивает вас своим API пропсов. Переходите на [`<DashboardLayout>`](./layouts.md) + компоненты, когда требуется гибкость.
- **Один `<PrismProvider>` на приложение.** Несколько провайдеров создают конфликтующие контексты темы и дублируют правила `CssBaseline`.
- **Используйте объявленные точки входа.** Сверьтесь со [справочником API](../../reference/api-index.mdx); произвольные пути к отдельным компонентам не публикуются.
- **Используйте формы на основе схем.** Связка [`<Field>` + `SchemaProvider`](./forms.md) обеспечивает единообразный пользовательский опыт без шаблонного кода для каждого поля.
- **Отображайте ошибки формы встроенно с помощью `<FormAlert>`**, а всплывающие уведомления (`<Snackbar>`) оставьте для кратковременных фоновых событий.
- **Используйте `createPrismStore` / `createPersistedStore` вместо чистого Zustand** для любого сохраняемого состояния — вспомогательные функции для версионированных настроек берут на себя миграции.

### Дополнительные руководства {#further-guides}

- [Состояние и сохранение данных](./state.md) — хранилища, гидратация и миграции.
- [HTTP-клиент](./http.md) — REST-запросы, отмена и перехватчики.
- [CLI для компонентов](./cli.md) — копирование и поддержка локального исходного кода компонентов.
- [Справочник API](../../reference/api-index.mdx) — все объявленные публичные экспорты.

## Смотрите также {#see-also}

- [Каталог компонентов](./components.md) — более 50 виджетов с описанием пропсов и примерами
- [Блоки](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Макеты](./layouts.md) — три каркаса приложения
- [Тема](./theme.md) — палитра, типографика, тёмный режим
- [Формы](./forms.md) — паттерны форм с поддержкой схем
- [Каталог хуков](./hooks-catalog.md) — React-хуки
- [netron-browser](../netron/browser.md) — RPC-клиент
- [netron-react](../netron/react.md) — React-хуки для RPC
- [Обзор фронтенда](../overview.md) — общая картина трёх пакетов
