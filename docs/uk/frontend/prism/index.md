---
sidebar_position: 1
id: "uk/frontend/prism/index"
slug: "/uk/docs/frontend/prism"
title: "Огляд"
description: "Дизайн-система для продакшн-фронтендів на React — MUI v9 + Prism."
locale: "uk"
canonicalId: "frontend/prism/index"
canonicalSha256: "ad2bc434071c592d"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> — це дизайн-система. Готові скомпоновані компоненти з підтримкою тем та цілі UI-блоки для створення продакшн-фронтендів на React, побудовані на **MUI v9** + **React 19**, інтегровані з **react-hook-form + zod** та готові до роботи з **Vite / Next / Remix** прямо з коробки.

```bash
pnpm add @omnitron-dev/prism
```

Для React Server Components розміщуйте провайдери та інтерактивні компоненти Prism на клієнтській межі. Опубліковані UI-точки входу оголошують `"use client"`. До серверно-нейтральних точок входу без `"use client"` (і без залежності від середовища виконання React чи MUI) належать `@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor` та `@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Ідіоми React 19 + MUI v9"}
Prism використовує найновіші патерни з обох базових бібліотек:

- **Без `forwardRef`** — React 19 передає `ref` безпосередньо через пропси, тому кожен компонент приймає `ref` як звичайний проп.
- **`slotProps` API** — заміна у v9 для застарілих сімейств `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}`.
- **Уніфікований `<Grid>` із `size={{ xs, sm, md }}`** — скорочення `<Grid item xs={...}>` із v1 більше немає.
- **Класи позиції для згрупованих елементів керування** — `ToggleButtonGroup` і `ButtonGroup` позначають дочірні елементи класами `firstButton` / `middleButton` / `lastButton`; перевизначення теми націлюються на ці класи замість застарілого селектора сусідів `:not(:first-of-type)`.

Шпаргалку з міграції на стороні споживача дивіться в розділах [Компоненти → Refs (React 19)](./components.md#refs-react-19) та [Компоненти → Slot props у MUI v9](./components.md#mui-v9-slot-props).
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

- [**Блоки**](./blocks.md) — скопіюйте `<DashboardBlock>`, заповніть слоти та випускайте екран.
- [**Макети**](./layouts.md) — керуйте маршрутизацією самостійно; використовуйте `<DashboardLayout>` як оболонку.
- [**Компоненти**](./components.md) — збирайте інтерфейс із `<Card>` / `<Table>` / `<Drawer>`.
- [**Тема**](./theme.md) — палітра, типографіка, тіні, щільність, темний режим.
- [**Форми**](./forms.md) — форми з підтримкою схем за допомогою `<Field>` + `SchemaProvider`.
- [**Каталог хуків**](./hooks-catalog.md) — усі 55 React-хуків.
- [**Мапи**](./maps.md) — автономна мапа MapLibre, маркери, вибір точки та шар покриття.

## Експорти підшляхів {#subpath-exports}

Публічні підшляхи — це явні експорти пакета з відповідними деклараціями JavaScript і TypeScript. Наприклад, доступні `./components/card`, `./components/table`, `./components/tabs`, `./components/chart` і `./components/map`. Директорія з вихідним кодом сама по собі не створює публічний шлях імпорту — експортів компонентів із символами підстановки (wildcard) немає.

Іменовані імпорти з кореня або `./components` відкидають невикористані модулі компонентів. Імпорт `Card` не утримує в бандлі рушії редактора, мап чи графіків. Обирайте публічний підшлях, коли це робить межу відкладеного завантаження (lazy-loading) маршруту чіткішою. Редактори, мапи, дослідницькі документи та вибірники емодзі мають завантажуватися разом із маршрутами, які їх використовують.

Імпортуйте задокументовані точки входу `styles.css` явно для компонентів, яким потрібен CSS; ці стилі залишаються з побічними ефектами (side-effectful) і зберігаються під час продакшн-оптимізації, тоді як опубліковані декларації `.d.ts` очищують внутрішні імпорти CSS із побічними ефектами та зберігають розширення типів сховища Immer у Zustand. Реєстрація локалі календаря залишається прив'язаною до його компонента. CI збирає споживачів із реального архіву пакета й перевіряє як видалення невикористаних залежностей, так і збереження залежностей календаря, мапи та таблиць стилів. Виконайте `pnpm check:packages` після збірки воркспейсу (або `pnpm -F @omnitron-dev/prism run test:dist`, щоб безпосередньо перевірити зібрані точки входу, статичні імпорти та бюджети байтів). Окремо вимірюйте фінальні чанки застосунку: їхній розмір залежить від обраних компонентів, peer-залежностей і меж маршрутів.


| Підшлях | Що експортує |
| ------- | --------------- |
| `@omnitron-dev/prism` | Іменовані імпорти з усього публічного API; невикористані модулі відкидаються |
| `@omnitron-dev/prism/ui` | Кураторський набір примітивів MUI v9 (118 експортів), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar` і `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, палітра, типографіка, тіні, пресети, утиліти для кольорів, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Спільні перевизначення фірмової теми Omnitron (`omnitronTheme`), токени та `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` і понад 45 семантичних іконок |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (приймає `muiLocale`), `<ProviderStack>`, комбінатори провайдерів (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), хелпери ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | Фіксований LTR `<PrismProvider>`, `<PrismThemeScript>`, `createPrismSsrThemeScope` і `usePrismContext` без включення `stylis-plugin-rtl` у бандл |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Іменовані імпорти з каталогу компонентів (плюс 38 окремих підшляхів компонентів у `/components/*` — див. [Каталог компонентів](./components.md#opt-in-component-imports) — і 5 підшляхів `styles.css` із побічними ефектами для `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` без вибірників дати/часу або бандлів редактора |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Мапа MapLibre (відкладене завантаження з PMTiles під час монтування), маркери, шари (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) і пошук місць |
| `@omnitron-dev/prism/components/editor` | `<Editor>` із підсвічуванням синтаксису в блоках коду як окремий чанк |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` зі звичайними редагованими блоками коду — без граматик lowlight і вибору мови |
| `@omnitron-dev/prism/components/tiptap-renderer` | Лише для читання `<TipTapRenderer>` і `registerTipTapNode` без залежностей редактора |
| `@omnitron-dev/prism/components/markdown-view` | Санітизований рендерер Markdown + HTML `<MarkdownView>` без граматик підсвічування синтаксису |
| `@omnitron-dev/prism/components/emoji` | Рендерер гліфів `<Emoji>` без каталогу пошуку для вибірника емодзі |
| `@omnitron-dev/prism/components/emoji-picker` | Лише `<EmojiPicker>` — набір даних займає ~80 kB у gzip |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` без повної панелі інструментів фільтрів або barrel-експорту іконок |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Автономна пігулка статусу `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | Серверно-нейтральний `createUpdateMonitor` (без `"use client"`, без React чи MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Серверно-нейтральні утиліти форматування десяткових чисел і сум монет (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Хелпери форм із підтримкою схем (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Усі 55 React-хуків |
| `@omnitron-dev/prism/state` | Фабрика сховищ на основі Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Провайдер симуляції зору та елементи керування |
| `@omnitron-dev/prism/netron` | Уніфікований Netron RPC, типи обмеженого читання (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, гарди автентифікації, UI підключення (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), транспорти токенів і хуки |
| `@omnitron-dev/prism/http` | Серверно-нейтральні хелпери HTTP-запитів (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | CLI-хелпери (використовуються бінарним файлом `prism`) |

Tree-shaking працює для кожного підшляху — імпортуйте найменшу область видимості, потрібну вашому бандлеру.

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

`<PrismProvider>` сам будує тему — вам не потрібно викликати `createPrismTheme()` і передавати її, і проп `theme` для цього відсутній. Він читає сховище налаштувань (персистентне, тож власні вибори користувача зберігаються після перезавантаження), підставляє значення з `defaultSettings` для всього не заданого, визначає `mode: 'system'` відповідно до налаштувань ОС і викликає `createPrismTheme()` з отриманим результатом. Консоль Omnitron передає `mode`, `preset` і `direction` через цей інтерфейс налаштувань.

`defaultSettings` приймає `mode`, `preset`, `direction`, `primaryColor`, `contrast`, `fontSize`, `fontFamily` і `navLayout`. Для виходу на рівень MUI використовуйте `themeOverrides`, який об'єднується зі згенерованою темою; `config` містить конфігурацію, не пов'язану з темою. `createPrismTheme()` експортується для створення теми поза межами провайдера (окреме дерево MUI, тест знімків), а не для передачі її назад у провайдер.

Окрім теми, провайдер налаштовує `CacheProvider` з Emotion, `ThemeProvider` з MUI, `PrismContext`, `LocalizationProvider` для dayjs (`dateAdapterLocale`, `dateLocaleText`), глобальні стилі фільтра зору та `CssBaseline`. Він **не** монтує `<SnackbarProvider>` або `<PrismIconProvider>` — монтуйте `<SnackbarProvider>` явно під час виклику `useSnackbar()`, а `<PrismIconProvider>` — коли перевизначаєте сімейство семантичних іконок.

Для складніших застосунків використовуйте `<ProviderStack>` (або `composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps` із `@omnitron-dev/prism/core`), щоб акуратно нашаровувати кілька провайдерів:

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

Prism постачає фабрики сховищ на основі Zustand (з вбудованими Immer + DevTools + опційним збереженням у `localStorage`). Використовуйте `createPrismStore` для загального стану та `createPersistedStore` для персистентного стану з міграцією з урахуванням версій:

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

Для персистентних налаштувань із міграціями передайте `version` і функцію зворотного виклику `migrate` через опції збереження:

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

Коли ви збільшуєте `version`, збережений стан із попередніх версій проходить через `migrate` перед тим, як бути прийнятим. (Дивіться також хелпери версійованих налаштувань у `@omnitron-dev/prism/state`.)

## Доступність {#accessibility}

`@omnitron-dev/prism/accessibility` експортує симуляцію зору через `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` і `getVisionModeStyles`. Дивіться [Доступність](./accessibility.md), щоб ознайомитися з фактичним API та процесом перевірки на рівні застосунку.

## Інтеграція з Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Готові прив'язки автентифікації та UI для застосунків, що взаємодіють із бекендом
Titan через Netron:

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

Точка входу `@omnitron-dev/prism/netron` також реекспортує UI-компоненти стану
з'єднання та авторизації (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), клієнтські транспорти токенів (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), middleware для помилок автентифікації (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`), `useNetronSensitiveQuery` (з `SensitiveQueryOptions`)
та всі хуки `@omnitron-dev/netron-react` — повний довідник хуків див. у
[netron/react](../netron/react.md).

## CLI — виконуваний файл `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI використовує шаблони з `templates/` (постачається разом із
пакетом), а також схему в `registry.json` для метаданих доступних
компонентів.

## Найкращі практики {#best-practices}

- **Обирайте найменший рівень.** [`<DashboardBlock>`](./blocks.md)
  швидший, ніж компонування з 12 компонентів, але обмежує
  вас своїм API пропсів. Коли потрібна гнучкість, перейдіть на
  [`<DashboardLayout>`](./layouts.md) + компоненти.
- **Один `<PrismProvider>` на застосунок.** Кілька провайдерів створюють
  конфліктні контексти теми та дублюють правила `CssBaseline`.
- **Використовуйте оголошені точки входу.** Звертайтеся до [індексу API](../../reference/api-index.mdx);
  довільні шляхи до окремих компонентів не публікуються.
- **Використовуйте форми на основі схем.** [`<Field>` +
  `SchemaProvider`](./forms.md) забезпечує узгоджений UX без
  шаблонного коду для кожного поля.
- **Відображайте помилки форм вбудовано через `<FormAlert>`**; залиште
  спливні сповіщення (`<Snackbar>`) для тимчасових фонових подій.
- **Використовуйте `createPrismStore` / `createPersistedStore` замість чистого
  Zustand** для будь-якого стану, що зберігається, — допоміжні утиліти
  версіонованих налаштувань обробляють міграції.

### Додаткові посібники {#further-guides}

- [Стан і збереження](./state.md) — сховища, гідратація та міграції.
- [HTTP-клієнт](./http.md) — REST-запити, скасування та перехоплювачі.
- [CLI компонентів](./cli.md) — копіювання та супровід локального коду компонентів.
- [Індекс API](../../reference/api-index.mdx) — кожен оголошений публічний експорт.

## Див. також {#see-also}

- [Каталог компонентів](./components.md) — понад 50 віджетів із
  пропсами та прикладами
- [Блоки](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Макети](./layouts.md) — три оболонки застосунку
- [Тема](./theme.md) — палітра, типографіка, темний режим
- [Форми](./forms.md) — патерни форм з підтримкою схем
- [Каталог хуків](./hooks-catalog.md) — React-хуки
- [netron-browser](../netron/browser.md) — RPC-клієнт
- [netron-react](../netron/react.md) — React-хуки для RPC
- [Огляд фронтенду](../overview.md) — картина з трьох пакетів
