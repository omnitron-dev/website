---
sidebar_position: 1
id: "uk/frontend/prism/index"
slug: "/uk/docs/frontend/prism"
title: "Огляд"
description: "Дизайн-система для продакшн React-фронтендів — MUI v9 + Prism."
locale: "uk"
canonicalId: "frontend/prism/index"
canonicalSha256: "cfd1734b680c39f6"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> — це дизайн-система. Готові скомпоновані
компоненти з підтримкою тем і цілі блоки інтерфейсу для створення
продакшн React-фронтендів — побудовані на базі **MUI v9** + **React 19**,
інтегровані з **react-hook-form + zod**, готові до роботи з **Vite /
Next / Remix** із коробки.

```bash
pnpm add @omnitron-dev/prism
```

Для React Server Components розміщуйте провайдери та інтерактивні компоненти Prism на
клієнтській межі. Опубліковані точки входу UI містять директиву `"use client"`.
Для серверних HTTP-викликів імпортуйте `@omnitron-dev/prism/http` безпосередньо.

:::tip{title="Ідіоми React 19 + MUI v9"}
Prism використовує найновіші патерни з обох базових бібліотек:

- **Без `forwardRef`** — React 19 передає `ref` безпосередньо через
  пропси, тому кожен компонент приймає `ref` як звичайний пропс.
- **`slotProps` API** — заміна у v9 для застарілих родин пропсів
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Уніфікований `<Grid>` із `size={{ xs, sm, md }}`** — скорочений запис
  `<Grid item xs={...}>` з v1 більше не використовується.
- **Класи позиціонування для згрупованих елементів керування** —
  `ToggleButtonGroup` і `ButtonGroup` позначають дочірні елементи класами
  `firstButton` / `middleButton` / `lastButton`; перевизначення теми
  спрямовуються на ці класи замість застарілого селектора сусідів
  `:not(:first-of-type)`.

Дивіться [Компоненти → Refs (React 19)](./components.md#refs-react-19)
та [Компоненти → slot-пропси MUI v9](./components.md#mui-v9-slot-props)
як шпаргалку з міграції на стороні споживача.
:::

## Три рівні API {#three-layers-of-api}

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

Оберіть рівень, який відповідає вашим потребам:

- [**Блоки**](./blocks.md) — скопіюйте `<DashboardBlock>`, заповніть
  слоти, випускайте готовий екран.
- [**Макети**](./layouts.md) — керуйте маршрутизацією самостійно; використовуйте
  `<DashboardLayout>` для каркасу.
- [**Компоненти**](./components.md) — збирайте інтерфейс із `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Тема**](./theme.md) — палітра, типографіка, тіні,
  щільність, темний режим.
- [**Форми**](./forms.md) — форми на основі схем із `<Field>` +
  `SchemaProvider`.
- [**Каталог хуків**](./hooks-catalog.md) — усі 55 React-хуків.
- [**Карти**](./maps.md) — автономна карта MapLibre, маркери,
  вибір точок і шар покриття.

## Експорти підшляхів {#subpath-exports}

Публічні підшляхи є явними експортами пакета з відповідними оголошеннями JavaScript і
TypeScript. Наприклад, доступні `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart` та `./components/map`.
Сама по собі директорія з вихідним кодом не створює публічний шлях імпорту;
групових (wildcard) експортів компонентів немає.

Іменовані імпорти з кореня або `./components` відкидають невикористані модулі компонентів.
Імпорт `Card` не тягне за собою рушії редактора, карт чи діаграм. Обирайте
публічний підшлях, коли це робить межу відкладеного завантаження маршруту чіткішою. Редактори,
карти, дослідницькі документи та палітри емодзі повинні завантажуватися разом із маршрутами, які їх
використовують.

Імпортуйте задокументовані точки входу `styles.css` явно для компонентів, яким потрібен CSS;
ці стилі залишаються з побічними ефектами (side-effectful) і зберігаються після продакшн-оптимізації.
Реєстрація локалей календаря залишається разом із його компонентом. CI збирає споживачів із реального
архіву пакета й перевіряє як видалення невикористаних залежностей, так і збереження
залежностей календаря, карт і таблиць стилів. Виконайте `pnpm check:packages` після
збірки робочого простору, щоб повторити цю перевірку. Вимірюйте фінальні чанки застосунку окремо:
розмір залежить від вибраних компонентів, peer-залежностей і меж маршрутів.


| Підшлях | Що експортує |
| ------- | --------------- |
| `@omnitron-dev/prism` | Іменовані імпорти в межах публічного API; невикористані модулі відкидаються |
| `@omnitron-dev/prism/ui` | Добірка примітивів MUI v9, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` та `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, палітра, типографіка, тіні, пресети, утиліти кольорів |
| `@omnitron-dev/prism/identity` | Спільні перевизначення фірмової теми Omnitron (`omnitronTheme`), токени та `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` і понад 45 семантичних іконок |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, комбінатори провайдерів (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA-помічники (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Іменовані імпорти з каталогу компонентів (плюс 30 покомпонентних підшляхів у `/components/*` — див. [Каталог компонентів](./components.md#opt-in-component-imports) — та підшляхи `styles.css` із побічними ефектами для `chart`, `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination` |
| `@omnitron-dev/prism/components/map` | Карта MapLibre, маркери, шари (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) і пошук місць |
| `@omnitron-dev/prism/components/editor` | Лише `<Editor>`, як окремий чанк |
| `@omnitron-dev/prism/components/emoji-picker` | Лише `<EmojiPicker>` — набір даних займає ~80 КБ у gzip |
| `@omnitron-dev/prism/forms` | Помічники для форм на основі схем (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Усі 55 React-хуків |
| `@omnitron-dev/prism/state` | Фабрика сховищ на базі Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Провайдер і елементи керування симуляцією особливостей зору |
| `@omnitron-dev/prism/netron` | Уніфікований Netron RPC, автентифікаційні гарди, UI з’єднання (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), транспорти токенів і хуки |
| `@omnitron-dev/prism/http` | Помічники HTTP-запитів (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | CLI-помічники (використовуються виконуваним файлом `prism`) |

Tree-shaking працює для кожного підшляху — імпортуйте найменшу область видимості,
яка потрібна вашому бандлеру.

## Мінімальне підключення {#minimum-wiring}

<PrismExample example="tabs" hydrate="visible" locale="uk" />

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

`<PrismProvider>` створює тему самостійно — ви не викликаєте
`createPrismTheme()` і не передаєте результат ззовні, та й пропса `theme`
для цього немає. Провайдер зчитує сховище налаштувань (збережене локально, щоб
власний вибір користувача зберігався після перезавантаження), підставляє значення з
`defaultSettings` для всього, що не задано, визначає `mode: 'system'`
відповідно до налаштувань ОС і викликає `createPrismTheme()` із
отриманим результатом. Консоль Omnitron передає `mode`, `preset` та
`direction` саме через цей інтерфейс налаштувань.

`defaultSettings` приймає `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` та
`navLayout`. Для налаштувань на рівні MUI використовуйте `themeOverrides`, який
об’єднується зі згенерованою темою; `config` містить конфігурацію, не пов’язану з темою.
Функція `createPrismTheme()` експортується для створення
теми поза межами провайдера (окремого дерева MUI, snapshot-тесту),
а не для передачі її назад у провайдер.

Окрім теми, провайдер налаштовує `CacheProvider` з Emotion,
`ThemeProvider` з MUI, `PrismContext`, `LocalizationProvider` для dayjs
(`dateAdapterLocale`, `dateLocaleText`), глобальні стилі фільтрів зору та
`CssBaseline`. Він **не** монтує `<SnackbarProvider>` або
`<PrismIconProvider>` — монтуйте `<SnackbarProvider>` явно під час виклику
`useSnackbar()`, а `<PrismIconProvider>` — коли перевизначаєте сімейство семантичних іконок.

Для складніших застосунків використовуйте `<ProviderStack>` (або `composeProviders`,
`createProviderStack`, `conditionalProvider`, `filterProviders`,
`withProviderProps` із `@omnitron-dev/prism/core`), щоб охайно нашаровувати кілька
провайдерів:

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

## Керування станом — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism постачається з фабриками сховищ на основі Zustand (із вбудованими Immer + DevTools +
опціональним збереженням у localStorage). Використовуйте
`createPrismStore` для загального стану та `createPersistedStore`
для збережуваного стану з міграціями, що враховують версію:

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

Для збережуваних налаштувань із міграціями передайте `version`
разом із колбеком `migrate` через опції persist:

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

Коли ви підвищуєте `version`, збережений стан із попередніх версій
проходить через `migrate` перед тим, як буде прийнятий. (Див. також
помічники версіонованих налаштувань у `@omnitron-dev/prism/state`.)

## Доступність {#accessibility}

`@omnitron-dev/prism/accessibility` експортує симуляцію особливостей зору через
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` та
`getVisionModeStyles`. Дивіться [Доступність](./accessibility.md), щоб ознайомитися з
фактичним API та процесом перевірки на рівні застосунку.

## Інтеграція з Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Попередньо налаштовані прив’язки автентифікації та UI для застосунків, що взаємодіють із бекендом Titan
через Netron:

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

Для конфігурацій із кількома бекендами:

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

Точка входу `@omnitron-dev/prism/netron` також повторно експортує UI-компоненти
стану з’єднання та авторизації (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), клієнтські транспорти токенів (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), middleware для помилок автентифікації (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`) та всі хуки `@omnitron-dev/netron-react` — дивіться
[netron/react](../netron/react.md) для повного довідника хуків.

## CLI — виконуваний файл `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI використовує шаблони з `templates/` (постачаються разом із
пакетом), а також схему в `registry.json` для отримання метаданих доступних
компонентів.

## Найкращі практики {#best-practices}

- **Обирайте найменший рівень.** Використати [`<DashboardBlock>`](./blocks.md)
  швидше, ніж збирати його з 12 компонентів, але це обмежує
  вас його API пропсів. Спускайтеся до [`<DashboardLayout>`](./layouts.md)
  + компонентів, коли потрібна гнучкість.
- **Один `<PrismProvider>` на застосунок.** Кілька провайдерів створюють
  конфліктні контексти теми та дублюють правила `CssBaseline`.
- **Використовуйте оголошені точки входу.** Звіряйтеся з [Індексом API](../../reference/api-index.mdx);
  довільні покомпонентні шляхи не публікуються.
- **Використовуйте форми на основі схем.** [`<Field>` +
  `SchemaProvider`](./forms.md) забезпечує узгоджений UX без
  шаблонного коду для кожного поля.
- **Показуйте помилки форм вбудовано через `<FormAlert>`**; спливаючі сповіщення
  (`toast` / `<Snackbar>`) залишайте для тимчасових фонових подій.
- **Віддавайте перевагу `createPrismStore` / `createPersistedStore` над чистим
  Zustand** для будь-якого стану, що зберігається — помічники версіонованих налаштувань
  опрацьовують міграції.

### Подальші посібники {#further-guides}

- [Стан і збереження](./state.md) — сховища, гідратація та міграції.
- [HTTP-клієнт](./http.md) — REST-запити, скасування та перехоплювачі.
- [CLI компонентів](./cli.md) — копіювання та супровід локального вихідного коду компонентів.
- [Індекс API](../../reference/api-index.mdx) — кожен оголошений публічний експорт.

## Дивіться також {#see-also}

- [Каталог компонентів](./components.md) — понад 50 віджетів із
  пропсами та прикладами
- [Блоки](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Макети](./layouts.md) — три каркаси застосунків
- [Тема](./theme.md) — палітра, типографіка, темний режим
- [Форми](./forms.md) — патерни форм на основі схем
- [Каталог хуків](./hooks-catalog.md) — React-хуки
- [netron-browser](../netron/browser.md) — RPC-клієнт
- [netron-react](../netron/react.md) — React-хуки для RPC
- [Огляд фронтенду](../overview.md) — картина з трьох пакетів
