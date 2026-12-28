---
sidebar_position: 1
id: "uk/frontend/prism/index"
slug: "/uk/docs/frontend/prism"
title: "Огляд"
description: "Дизайн-система для продакшн-фронтендів на React — MUI v9 + Prism."
locale: "uk"
canonicalId: "frontend/prism/index"
canonicalSha256: "8ed96ceaae45e0a8"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> — це дизайн-система. Готові скомпоновані компоненти з підтримкою тем і цілі блоки інтерфейсу для створення продакшн-фронтендів на React — побудована на **MUI v9** + **React 19**, інтегрована з **react-hook-form + zod** і готова до роботи з **Vite / Next / Remix** «з коробки».

```bash
pnpm add @omnitron-dev/prism
```

Для React Server Components розміщуйте провайдери та інтерактивні компоненти Prism на клієнтській межі (`client boundary`). Опубліковані точки входу інтерфейсу користувача містять директиву `"use client"`. Для серверних HTTP-запитів імпортуйте `@omnitron-dev/prism/http` безпосередньо.

:::tip{title="Ідіоми React 19 + MUI v9"}
Prism використовує найновіші патерни з обох базових бібліотек:

- **Без `forwardRef`** — React 19 передає `ref` безпосередньо через пропси, тому кожен компонент приймає `ref` як звичайний проп.
- **API `slotProps`** — заміна у v9 для застарілих родин пропсів
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Уніфікований `<Grid>` із `size={{ xs, sm, md }}`** — скорочення
  `<Grid item xs={...}>` із v1 більше не використовується.
- **Класи позиціонування для згрупованих елементів керування** —
  `ToggleButtonGroup` і `ButtonGroup` позначають дочірні елементи класами
  `firstButton` / `middleButton` / `lastButton`; перевизначення теми
  спрямовані саме на ці класи замість застарілого селектора сусідів
  `:not(:first-of-type)`.

Див. [Компоненти → Refs (React 19)](./components.md#refs-react-19)
та [Компоненти → slot-пропси MUI v9](./components.md#mui-v9-slot-props),
щоб ознайомитися зі шпаргалкою з міграції на стороні споживача.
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
  слоти й випускайте екран.
- [**Макети**](./layouts.md) — керуйте маршрутизацією самостійно;
  використовуйте `<DashboardLayout>` як оболонку.
- [**Компоненти**](./components.md) — збирайте інтерфейс із `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Тема**](./theme.md) — палітра, типографіка, тіні, щільність,
  темний режим.
- [**Форми**](./forms.md) — форми на основі схем із `<Field>` +
  `SchemaProvider`.
- [**Каталог хуків**](./hooks-catalog.md) — усі 55 хуків React.
- [**Мапи**](./maps.md) — самостійна мапа MapLibre, маркери,
  вибір точки та шар покриття.

## Експорти підшляхів {#subpath-exports}

Публічні підшляхи є явними експортами пакета з відповідними оголошеннями
JavaScript і TypeScript. Наприклад, доступні `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart` та `./components/map`.
Сам по собі каталог у вихідному коді не створює публічного шляху імпорту;
експорти компонентів за шаблоном (wildcard) відсутні.

Іменовані імпорти з кореня пакета або з `./components` відкидають невикористані
модулі компонентів. Імпорт `Card` не тягне за собою редактор, мапи чи рушії
графіків. Обирайте публічний підшлях, коли це робить межу лінивого завантаження
маршруту чіткішою. Редактори, мапи, дослідницькі документи та палітри емодзі
повинні завантажуватися разом із маршрутами, які їх використовують.

Явно імпортуйте задокументовані точки входу `styles.css` для компонентів, яким
потрібен CSS; ці стилі зберігають побічні ефекти й не видаляються під час
продакшн-оптимізації, тоді як опубліковані оголошення `.d.ts` прибирають внутрішні
імпорти CSS із побічними ефектами та зберігають розширення типів сховища Immer у
Zustand. Реєстрація локалей календаря залишається разом із його компонентом. CI
збирає споживачів із реального архіву пакета й перевіряє як видалення
невикористаних залежностей, так і збереження залежностей календаря, мапи та
таблиць стилів. Запустіть `pnpm check:packages` після збірки воркспейсу, щоб
повторити цю перевірку. Оцінюйте фінальні чанки застосунку окремо: їхній розмір
залежить від обраних компонентів, peer-залежностей і меж маршрутів.


| Підшлях | Що експортує |
| ------- | ------------ |
| `@omnitron-dev/prism` | Іменовані імпорти з усього публічного API; невикористані модулі відкидаються |
| `@omnitron-dev/prism/ui` | Добірка примітивів MUI v9, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar`, а також `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, палітра, типографіка, тіні, пресети, утиліти для кольорів |
| `@omnitron-dev/prism/identity` | Спільні перевизначення фірмової теми Omnitron (`omnitronTheme`), токени та `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` і понад 45 семантичних іконок |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, комбінатори провайдерів (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA-хелпери (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Іменовані імпорти з каталогу компонентів (плюс 30 підшляхів окремих компонентів у `/components/*` — див. [Каталог компонентів](./components.md#opt-in-component-imports) — і підшляхи `styles.css` із побічними ефектами для `chart`, `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination` |
| `@omnitron-dev/prism/components/map` | Мапа MapLibre, маркери, шари (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) та пошук місць |
| `@omnitron-dev/prism/components/editor` | Лише `<Editor>`, як окремий чанк |
| `@omnitron-dev/prism/components/emoji-picker` | Лише `<EmojiPicker>` — набір даних важить ~80 кБ у gzip |
| `@omnitron-dev/prism/forms` | Хелпери для форм на основі схем (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Усі 55 хуків React |
| `@omnitron-dev/prism/state` | Фабрика сховищ на базі Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Провайдер і елементи керування для симуляції особливостей зору |
| `@omnitron-dev/prism/netron` | Уніфікований Netron RPC, типи обмеженого читання (`QueryCapacityError`, `QueryLimits`), auth guards, UI стану з'єднання (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), транспорти токенів і хуки |
| `@omnitron-dev/prism/http` | Хелпери HTTP-клієнта (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Хелпери CLI (використовуються бінарним файлом `prism`) |

Tree-shaking працює для кожного підшляху — імпортуйте найменшу область
видимості, потрібну вашому бандлеру.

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

`<PrismProvider>` самостійно будує тему — вам не потрібно викликати
`createPrismTheme()` і передавати її, та й сам проп `theme` відсутній.
Він зчитує сховище налаштувань (персистентне, тож власний вибір
користувача зберігається після перезавантаження), підставляє значення з
`defaultSettings` для всього неналаштованого, визначає `mode: 'system'`
відповідно до налаштувань ОС і викликає `createPrismTheme()` із
результатом. Консоль Omnitron передає `mode`, `preset` і `direction`
через цей інтерфейс налаштувань.

`defaultSettings` приймає `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` та
`navLayout`. Для точкових налаштувань на рівні MUI використовуйте
`themeOverrides`, які зливаються зі згенерованою темою; `config`
містить конфігурацію, не пов'язану з темою. `createPrismTheme()`
експортується для створення теми поза межами провайдера (окреме
дерево MUI, snapshot-тест), а не для передачі теми назад у провайдер.

Окрім теми, провайдер налаштовує `CacheProvider` від Emotion,
`ThemeProvider` від MUI, `PrismContext`, `LocalizationProvider` для dayjs
(`dateAdapterLocale`, `dateLocaleText`), глобальні стилі фільтрів зору та
`CssBaseline`. Він **не** монтує `<SnackbarProvider>` або
`<PrismIconProvider>` — монтуйте `<SnackbarProvider>` явно, коли
викликаєте `useSnackbar()`, і `<PrismIconProvider>`, коли перевизначаєте
родину семантичних іконок.

Для складніших застосунків використовуйте `<ProviderStack>` (або
`composeProviders`, `createProviderStack`, `conditionalProvider`,
`filterProviders`, `withProviderProps` із `@omnitron-dev/prism/core`), щоб
акуратно нашаровувати кілька провайдерів:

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

## Управління станом — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism постачається з фабриками сховищ на базі Zustand (із вбудованими
Immer + DevTools + опційним збереженням у localStorage). Використовуйте
`createPrismStore` для звичайного стану та `createPersistedStore` для
персистентного стану з міграціями з урахуванням версій:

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

Для персистентних налаштувань із міграціями передайте `version` і
колбек `migrate` через параметри персистенції:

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

Коли ви збільшуєте `version`, збережений стан попередніх версій
проходить через `migrate` перед тим, як буде застосований. (Див. також
хелпери версіонованих налаштувань у `@omnitron-dev/prism/state`.)

## Доступність {#accessibility}

`@omnitron-dev/prism/accessibility` експортує симуляцію особливостей зору через
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` та
`getVisionModeStyles`. Див. [Доступність](./accessibility.md), щоб дізнатися
про реальну поверхню API та робочий процес перевірки на рівні застосунку.

## Інтеграція з Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Готові прив'язки автентифікації та UI для застосунків, що взаємодіють із
бекендом Titan через Netron:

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

Точка входу `@omnitron-dev/prism/netron` також повторно експортує
UI-компоненти стану з'єднання й авторизації (`ConnectionAware`,
`RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), клієнтські транспорти токенів
(`BearerClientTokenTransport`, `CookieClientTokenTransport`,
`HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`),
middleware для помилок автентифікації (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`), а також усі хуки `@omnitron-dev/netron-react` — див.
[netron/react](../netron/react.md) для повного довідника хуків.

## CLI — утиліта `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI використовує шаблони з `templates/` (постачаються разом із пакетом),
а також схему в `registry.json` для отримання метаданих доступних компонентів.

## Найкращі практики {#best-practices}

- **Обирайте найменший достатній рівень.** [`<DashboardBlock>`](./blocks.md)
  швидший у використанні, ніж композиція з 12 компонентів, але обмежує
  вас своїм API пропсів. Спускайтеся до [`<DashboardLayout>`](./layouts.md)
  + компоненти, коли вам потрібна гнучкість.
- **Один `<PrismProvider>` на застосунок.** Кілька провайдерів створюють
  конфліктні контексти тем і дублюють правила `CssBaseline`.
- **Використовуйте оголошені точки входу.** Звертайтеся до
  [Індексу API](../../reference/api-index.mdx); довільні шляхи до окремих
  компонентів не публікуються.
- **Використовуйте форми на основі схем.** [`<Field>` +
  `SchemaProvider`](./forms.md) забезпечує узгоджений UX без шаблонного коду
  для кожного поля.
- **Показуйте помилки форм вбудовано через `<FormAlert>`**; залиште
  сповіщення (`<Snackbar>`) для тимчасових фонових подій.
- **`createPrismStore` / `createPersistedStore` замість сирого Zustand**
  для будь-якого персистентного стану — хелпери версіонованих налаштувань
  керують міграціями.

### Додаткові посібники {#further-guides}

- [Стан і персистенція](./state.md) — сховища, гідратація та міграції.
- [HTTP-клієнт](./http.md) — REST-запити, скасування та перехоплювачі.
- [CLI для компонентів](./cli.md) — копіювання та супровід локального коду компонентів.
- [Індекс API](../../reference/api-index.mdx) — усі оголошені публічні експорти.

## Дивіться також {#see-also}

- [Каталог компонентів](./components.md) — понад 50 віджетів із пропсами та прикладами
- [Блоки](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Макети](./layouts.md) — три оболонки застосунку
- [Тема](./theme.md) — палітра, типографіка, темний режим
- [Форми](./forms.md) — патерни форм на основі схем
- [Каталог хуків](./hooks-catalog.md) — хуки React
- [netron-browser](../netron/browser.md) — RPC-клієнт
- [netron-react](../netron/react.md) — хуки React для RPC
- [Огляд фронтенду](../overview.md) — загальна картина трьох пакетів
