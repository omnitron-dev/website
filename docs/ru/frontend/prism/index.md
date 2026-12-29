---
sidebar_position: 1
id: "ru/frontend/prism/index"
slug: "/ru/docs/frontend/prism"
title: "Обзор"
description: "Дизайн-система для продакшен-фронтендов на React — MUI v9 + Prism."
locale: "ru"
canonicalId: "frontend/prism/index"
canonicalSha256: "73d3076780ddbae9"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> — это дизайн-система: готовые композитные
компоненты с поддержкой тем и целые блоки интерфейса для создания
продакшен-фронтендов на React. Она построена на **MUI v9** + **React 19**,
интегрирована с **react-hook-form + zod** и готова к работе с **Vite /
Next / Remix** прямо из коробки.

```bash
pnpm add @omnitron-dev/prism
```

При использовании React Server Components размещайте провайдеры и интерактивные
компоненты Prism на клиентской границе. Опубликованные точки входа UI содержат
директиву `"use client"`. К серверно-нейтральным точкам входа без `"use client"`
(и без зависимости от среды выполнения React или MUI) относятся
`@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor` и
`@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Идиомы React 19 + MUI v9"}
Prism использует актуальные паттерны обеих базовых библиотек:

- **Без `forwardRef`** — React 19 передаёт `ref` напрямую через
  пропсы, поэтому каждый компонент принимает `ref` как обычный проп.
- **API `slotProps`** — замена в v9 для устаревших семейств пропсов
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Единый `<Grid>` с `size={{ xs, sm, md }}`** — сокращённая запись
  `<Grid item xs={...}>` из v1 удалена.
- **Классы позиционирования для сгруппированных элементов управления** —
  `ToggleButtonGroup` и `ButtonGroup` помечают дочерние элементы классами
  `firstButton` / `middleButton` / `lastButton`; переопределения темы
  используют эти классы вместо устаревшего селектора соседних элементов
  `:not(:first-of-type)`.

Шпаргалку по миграции на стороне потребителя смотрите в разделах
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

Выберите уровень, который соответствует вашей задаче:

- [**Блоки**](./blocks.md) — скопируйте `<DashboardBlock>`, заполните
  слоты и выпустите готовый экран.
- [**Макеты**](./layouts.md) — управляйте маршрутизацией самостоятельно;
  используйте `<DashboardLayout>` в качестве оболочки.
- [**Компоненты**](./components.md) — собирайте интерфейс из `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Тема**](./theme.md) — палитра, типографика, тени, плотность,
  тёмный режим.
- [**Формы**](./forms.md) — формы на основе схем с `<Field>` +
  `SchemaProvider`.
- [**Каталог хуков**](./hooks-catalog.md) — все 55 React-хуков.
- [**Карты**](./maps.md) — автономная карта MapLibre, маркеры,
  выбор точки и слой покрытия.

## Экспорты подпутей {#subpath-exports}

Публичные подпути — это явные экспорты пакета с соответствующими объявлениями
JavaScript и TypeScript. Например, доступны `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart` и `./components/map`.
Наличие каталога с исходным кодом само по себе не создаёт публичный путь импорта;
шаблонных (wildcard) экспортов компонентов нет.

Именованные импорты из корня или `./components` отбрасывают неиспользуемые модули
компонентов. Импорт `Card` не тянет за собой редактор, карты или движки графиков.
Выбирайте публичный подпуть, когда это делает границу ленивой загрузки маршрута
более явной. Редакторы, карты, исследовательские документы и палитры эмодзи должны
загружаться вместе с использующими их маршрутами.

Импортируйте задокументированные точки входа `styles.css` явно для компонентов,
которым нужен CSS; эти стили сохраняют побочные эффекты и не удаляются при
продакшен-оптимизации, тогда как опубликованные объявления `.d.ts` очищают
внутренние импорты CSS с побочными эффектами и сохраняют расширение типов хранилища
Immer в Zustand. Регистрация локалей календаря остаётся рядом с его компонентом.
CI собирает приложения-потребители из реального архива пакета и проверяет как
удаление неиспользуемых зависимостей, так и сохранение зависимостей календаря,
карты и таблиц стилей. Запустите `pnpm check:packages` после сборки рабочего
пространства (или `pnpm -F @omnitron-dev/prism run test:dist`, чтобы напрямую
проверить собранные точки входа, статические импорты и бюджеты размера в байтах).
Измеряйте итоговые чанки приложения отдельно: их размер зависит от выбранных
компонентов, peer-зависимостей и границ маршрутов.


| Подпуть | Что экспортирует |
| ------- | --------------- |
| `@omnitron-dev/prism` | Именованные импорты из публичного API; неиспользуемые модули отбрасываются |
| `@omnitron-dev/prism/ui` | Отобранные примитивы MUI v9, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar`, а также `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, палитра, типографика, тени, пресеты, утилиты работы с цветом, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Общие переопределения фирменной темы Omnitron (`omnitronTheme`), токены и `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` и более 45 семантических иконок |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, комбинаторы провайдеров (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA-хелперы (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | Фиксированный LTR-вариант `<PrismProvider>`, `<PrismThemeScript>`, `createPrismSsrThemeScope` и `usePrismContext` без включения `stylis-plugin-rtl` в бандл |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Именованные импорты из каталога компонентов (плюс 37 покомпонентных подпутей в `/components/*` — см. [Каталог компонентов](./components.md#opt-in-component-imports) — и 5 подпутей `styles.css` с побочными эффектами для `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Карта MapLibre (лениво загружается с PMTiles при монтировании), маркеры, слои (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) и поиск мест |
| `@omnitron-dev/prism/components/editor` | `<Editor>` с блоками кода с подсветкой синтаксиса в виде отдельного чанка |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` с обычными редактируемыми блоками кода — без грамматик lowlight и выбора языка |
| `@omnitron-dev/prism/components/tiptap-renderer` | Доступный только для чтения `<TipTapRenderer>` и `registerTipTapNode` без зависимостей редактора |
| `@omnitron-dev/prism/components/markdown-view` | Безопасный рендерер Markdown + HTML `<MarkdownView>` без грамматик подсветки синтаксиса |
| `@omnitron-dev/prism/components/emoji` | Рендерер глифов `<Emoji>` без каталога поиска выбора эмодзи |
| `@omnitron-dev/prism/components/emoji-picker` | Только `<EmojiPicker>` — набор данных занимает ~80 кБ в gzip |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` без полной панели фильтров и общего экспорта иконок |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Автономный индикатор статуса `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | Серверно-нейтральный `createUpdateMonitor` (без `"use client"`, без React и MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Серверно-нейтральные утилиты форматирования десятичных чисел и сумм монет (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Хелперы форм на основе схем (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Все 55 React-хуков |
| `@omnitron-dev/prism/state` | Фабрика хранилищ на базе Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Провайдер и элементы управления для симуляции особенностей зрения |
| `@omnitron-dev/prism/netron` | Унифицированный Netron RPC, типы ограниченных чтений (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, гарды авторизации, UI состояния подключения (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), транспорты токенов и хуки |
| `@omnitron-dev/prism/http` | Серверно-нейтральные хелперы HTTP-клиента (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Хелперы CLI (используются бинарным файлом `prism`) |

Tree-shaking работает для каждого подпути — импортируйте минимальную область,
которая нужна вашему бандлеру.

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
`createPrismTheme()` и передавать её, и у него нет пропа `theme`.
Он читает хранилище настроек (персистентное, поэтому выбор пользователя
сохраняется после перезагрузки), подставляет значения из `defaultSettings` для
всего, что не задано, вычисляет `mode: 'system'` на основе настроек ОС и
вызывает `createPrismTheme()` с полученным результатом. Консоль Omnitron
передаёт `mode`, `preset` и `direction` через этот интерфейс настроек.

`defaultSettings` принимает `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` и
`navLayout`. Для тонкой настройки на уровне MUI используйте `themeOverrides`,
который объединяется со сгенерированной темой; `config` содержит конфигурацию,
не относящуюся к теме. Функция `createPrismTheme()` экспортируется для создания
темы вне провайдера (для автономного дерева MUI или снапшот-теста), а не для
передачи готовой темы обратно внутрь.

Помимо темы, провайдер настраивает `CacheProvider` из Emotion,
`ThemeProvider` из MUI, `PrismContext`, `LocalizationProvider` из dayjs
(`dateAdapterLocale`, `dateLocaleText`), глобальные стили фильтров зрения и
`CssBaseline`. Он **не** монтирует `<SnackbarProvider>` или
`<PrismIconProvider>` — монтируйте `<SnackbarProvider>` явно при вызове
`useSnackbar()`, а `<PrismIconProvider>` — при переопределении семейства
семантических иконок.

Для более сложных приложений используйте `<ProviderStack>` (или `composeProviders`,
`createProviderStack`, `conditionalProvider`, `filterProviders`,
`withProviderProps` из `@omnitron-dev/prism/core`), чтобы аккуратно
наслаивать несколько провайдеров:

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

Prism поставляет фабрики хранилищ на базе Zustand (со встроенными Immer,
DevTools и опциональным сохранением в localStorage). Используйте
`createPrismStore` для обычного состояния и `createPersistedStore` для
персистентного состояния с поддержкой версионированной миграции:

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

Для персистентных настроек с миграциями передайте `version` и
колбэк `migrate` через опции persist:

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

При увеличении `version` сохранённое состояние предыдущих версий
проходит через `migrate` перед применением. (См. также хелперы
версионированных настроек в `@omnitron-dev/prism/state`.)

## Доступность {#accessibility}

`@omnitron-dev/prism/accessibility` экспортирует инструменты симуляции зрения
через `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` и
`getVisionModeStyles`. Подробности о доступном API и рабочем процессе проверки
на уровне приложения смотрите в разделе [Доступность](./accessibility.md).

## Интеграция с Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Предварительно настроенные привязки авторизации и UI для приложений, которые
взаимодействуют с бэкендом Titan через Netron:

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
`NoopTokenStorage`), middleware обработки ошибок авторизации (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`), `useNetronSensitiveQuery` (с `SensitiveQueryOptions`),
а также все хуки `@omnitron-dev/netron-react` — полный справочник по хукам
смотрите в [netron/react](../netron/react.md).

## CLI — бинарный файл `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI использует шаблоны из `templates/` (поставляются в составе пакета),
а также схему из `registry.json` для получения метаданных доступных компонентов.

## Лучшие практики {#best-practices}

- **Выбирайте наименьший слой.** [`<DashboardBlock>`](./blocks.md)
  использовать быстрее, чем собирать дашборд из 12 компонентов, но он ограничивает
  вас своим API пропсов. Спускайтесь к [`<DashboardLayout>`](./layouts.md)
  + компонентам, когда вам нужна гибкость.
- **Один `<PrismProvider>` на приложение.** Несколько провайдеров создают
  конфликтующие контексты темы и дублируют правила `CssBaseline`.
- **Используйте объявленные точки входа.** Сверьтесь с [индексом API](../../reference/api-index.mdx);
  произвольные пути к отдельным компонентам не публикуются.
- **Используйте формы на основе схем.** [`<Field>` +
  `SchemaProvider`](./forms.md) обеспечивает единообразный UX без
  шаблонного кода для каждого поля.
- **Отображайте ошибки форм встроенно через `<FormAlert>`**;
  всплывающие уведомления (`<Snackbar>`) оставьте для кратковременных фоновых событий.
- **Предпочитайте `createPrismStore` / `createPersistedStore` чистому
  Zustand** для любого сохраняемого состояния — вспомогательные функции для версионируемых
  настроек берут на себя миграции.

### Дополнительные руководства {#further-guides}

- [Состояние и сохранение](./state.md) — хранилища, гидратация и миграции.
- [HTTP-клиент](./http.md) — REST-запросы, отмена и перехватчики.
- [CLI компонентов](./cli.md) — копирование и сопровождение локального исходного кода компонентов.
- [Индекс API](../../reference/api-index.mdx) — все объявленные публичные экспорты.

## Смотрите также {#see-also}

- [Каталог компонентов](./components.md) — 50+ виджетов с
  пропсами и примерами
- [Блоки](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Макеты](./layouts.md) — три каркаса приложений
- [Тема](./theme.md) — палитра, типографика, тёмная тема
- [Формы](./forms.md) — паттерны форм с поддержкой схем
- [Каталог хуков](./hooks-catalog.md) — React-хуки
- [netron-browser](../netron/browser.md) — RPC-клиент
- [netron-react](../netron/react.md) — React-хуки для RPC
- [Обзор фронтенда](../overview.md) — общая картина из трёх пакетов
