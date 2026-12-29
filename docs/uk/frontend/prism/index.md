---
sidebar_position: 1
id: "uk/frontend/prism/index"
slug: "/uk/docs/frontend/prism"
title: "Огляд"
description: "Дизайн-система для продакшн-фронтендів на React — MUI v9 + Prism."
locale: "uk"
canonicalId: "frontend/prism/index"
canonicalSha256: "73d3076780ddbae9"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> — це дизайн-система. Готові скомпоновані
компоненти з підтримкою тем та цілі UI-блоки для створення
продакшн-фронтендів на React — побудована на **MUI v9** + **React 19**,
інтегрована з **react-hook-form + zod**, готова для **Vite /
Next / Remix** «з коробки».

```bash
pnpm add @omnitron-dev/prism
```

Для React Server Components розміщуйте провайдери та інтерактивні компоненти Prism
на клієнтській межі. Опубліковані UI-точки входу оголошують `"use client"`.
До серверно-нейтральних точок входу без `"use client"` (і без залежності від
середовища виконання React або MUI) належать `@omnitron-dev/prism/http`,
`@omnitron-dev/prism/update-monitor` та
`@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Ідіоми React 19 + MUI v9"}
Prism використовує найновіші патерни з обох базових бібліотек:

- **Без `forwardRef`** — React 19 передає `ref` безпосередньо
  через пропси, тому кожен компонент приймає `ref` як звичайний проп.
- **`slotProps` API** — заміна в v9 застарілих сімейств пропсів
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Уніфікований `<Grid>` із `size={{ xs, sm, md }}`** — скороченого
  синтаксису `<Grid item xs={...}>` з v1 більше немає.
- **Класи позиції для згрупованих елементів керування** —
  `ToggleButtonGroup` та `ButtonGroup` позначають дочірні елементи класами
  `firstButton` / `middleButton` / `lastButton`; перевизначення теми
  націлені на ці класи замість застарілого
  сусіднього селектора `:not(:first-of-type)`.

Див. [Компоненти → Refs (React 19)](./components.md#refs-react-19)
та [Компоненти → Пропси слотів MUI v9](./components.md#mui-v9-slot-props),
щоб переглянути шпаргалку з міграції для споживачів.
:::

## Три шари API {#three-layers-of-api}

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
  слоти, випустіть екран.
- [**Макети**](./layouts.md) — керуйте маршрутизацією самостійно; використовуйте
  `<DashboardLayout>` як оболонку.
- [**Компоненти**](./components.md) — збирайте інтерфейс із `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Тема**](./theme.md) — палітра, типографіка, тіні,
  щільність, темний режим.
- [**Форми**](./forms.md) — форми з підтримкою схем на основі `<Field>` +
  `SchemaProvider`.
- [**Каталог хуків**](./hooks-catalog.md) — усі 55 хуків React.
- [**Карти**](./maps.md) — самостійно розміщена карта MapLibre, маркери,
  вибір точки та шар покриття.

## Експорти підшляхів {#subpath-exports}

Публічні підшляхи — це явні експорти пакета з відповідними оголошеннями JavaScript і
TypeScript. Наприклад, доступні `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart` і `./components/map`.
Сам по собі каталог вихідного коду не створює публічного шляху імпорту;
групових експортів для компонентів немає.

Іменовані імпорти з кореня або `./components` відкидають невикористані модулі компонентів.
Імпорт `Card` не тягне за собою редактор, карти або рушії діаграм. Обирайте
публічний підшлях, коли це робить межу лінивого завантаження маршруту чіткішою. Редактори,
карти, дослідницькі документи та панелі вибору емодзі мають завантажуватися разом із маршрутами,
які їх використовують.

Імпортуйте задокументовані точки входу `styles.css` явно для компонентів, яким потрібен CSS;
ці стилі зберігають побічні ефекти й витримують продакшн-оптимізацію, тоді як
опубліковані оголошення `.d.ts` видаляють внутрішні імпорти CSS із побічними ефектами та
зберігають розширення типів сховища Immer у Zustand. Реєстрація локалей календаря залишається прив'язаною до його компонента. CI збирає споживачів із
реального архіву пакета й перевіряє як видалення невикористаних залежностей, так і
збереження залежностей календаря, карти та таблиць стилів. Запустіть
`pnpm check:packages` після збірки воркспейсу (або `pnpm -F @omnitron-dev/prism run test:dist`,
щоб безпосередньо перевірити зібрані точки входу, статичні імпорти й бюджети розміру в байтах).
Вимірюйте фінальні чанки застосунку окремо: розмір залежить від обраних
компонентів, peer-залежностей і меж маршрутів.


| Підшлях | Що експортує |
| ------- | ------------ |
| `@omnitron-dev/prism` | Іменовані імпорти з усього публічного API; невикористані модулі відкидаються |
| `@omnitron-dev/prism/ui` | Добірка примітивів MUI v9, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar`, а також `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, палітра, типографіка, тіні, пресети, утиліти кольорів, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Спільні перевизначення фірмової теми Omnitron (`omnitronTheme`), токени та `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` і 45+ семантичних іконок |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, комбінатори провайдерів (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), допоміжні засоби ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | Фіксований LTR `<PrismProvider>`, `<PrismThemeScript>`, `createPrismSsrThemeScope` та `usePrismContext` без включення `stylis-plugin-rtl` у бандл |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Іменовані імпорти з каталогу компонентів (плюс 37 покомпонентних підшляхів у `/components/*` — див. [Каталог компонентів](./components.md#opt-in-component-imports) — і 5 підшляхів `styles.css` із побічними ефектами для `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Карта MapLibre (ліниво завантажується з PMTiles під час монтування), маркери, шари (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) та пошук місць |
| `@omnitron-dev/prism/components/editor` | `<Editor>` із блоками коду з підсвіткою синтаксису як окремий чанк |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` зі звичайними редагованими блоками коду — не включає граматики lowlight і вибір мови |
| `@omnitron-dev/prism/components/tiptap-renderer` | Лише для читання `<TipTapRenderer>` та `registerTipTapNode` без залежностей редактора |
| `@omnitron-dev/prism/components/markdown-view` | Санітизований рендерер Markdown + HTML `<MarkdownView>` без граматик підсвітки синтаксису |
| `@omnitron-dev/prism/components/emoji` | Рендерер гліфів `<Emoji>` без каталогу пошуку для вибору емодзі |
| `@omnitron-dev/prism/components/emoji-picker` | Лише `<EmojiPicker>` — набір даних займає ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` без повної панелі фільтрів або barrel-експорту іконок |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Автономна мітка статусу `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | Серверно-нейтральний `createUpdateMonitor` (без `"use client"`, без React чи MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Серверно-нейтральні утиліти форматування десяткових чисел і сум монет (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Допоміжні функції для форм із підтримкою схем (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Усі 55 хуків React |
| `@omnitron-dev/prism/state` | Фабрика сховищ на базі Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Провайдер та елементи керування симуляцією зору |
| `@omnitron-dev/prism/netron` | Уніфікований Netron RPC, типи обмежених читань (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, гарди автентифікації, UI стану з'єднання (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), транспорти токенів і хуки |
| `@omnitron-dev/prism/http` | Серверно-нейтральні допоміжні засоби HTTP-клієнта (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Допоміжні утиліти CLI (використовуються бінарним файлом `prism`) |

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
`createPrismTheme()` для передачі всередину, і пропа `theme` для цього
не існує. Він читає сховище налаштувань (персистентне, тож вибір
користувача зберігається після перезавантаження), використовує значення з
`defaultSettings` для всього, що не задано, розв'язує `mode: 'system'`
відповідно до налаштувань ОС і викликає `createPrismTheme()` із
результатом. Консоль Omnitron передає `mode`, `preset` та
`direction` через цей інтерфейс налаштувань.

`defaultSettings` приймає `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` та
`navLayout`. Для виходу на рівень MUI використовуйте `themeOverrides`, який
об'єднується зі згенерованою темою; `config` містить конфігурацію, що не
стосується теми. `createPrismTheme()` експортується для створення
теми поза провайдером (автономне дерево MUI, знімок у
тесті), а не для передачі її назад у провайдер.

Окрім теми, провайдер налаштовує `CacheProvider` з Emotion, `ThemeProvider`
з MUI, `PrismContext`, `LocalizationProvider` для dayjs
(`dateAdapterLocale`, `dateLocaleText`), глобальні стилі фільтрів зору та
`CssBaseline`. Він **не** монтує `<SnackbarProvider>` або
`<PrismIconProvider>` — монтуйте `<SnackbarProvider>` явно під час виклику
`useSnackbar()`, а `<PrismIconProvider>` — коли перевизначаєте сімейство семантичних
іконок.

Для складніших застосунків використовуйте `<ProviderStack>` (або `composeProviders`,
`createProviderStack`, `conditionalProvider`, `filterProviders`,
`withProviderProps` з `@omnitron-dev/prism/core`), щоб охайно нашаровувати
кілька провайдерів:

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

Prism постачається з фабриками сховищ на базі Zustand (із вбудованими Immer + DevTools +
опційним збереженням у localStorage). Використовуйте
`createPrismStore` для загального стану та `createPersistedStore`
для персистентного стану з міграцією на основі версій:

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

Для персистентних налаштувань із міграціями передайте `version`
разом із колбеком `migrate` через опції персистентності:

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

Коли ви підвищуєте `version`, збережений стан зі старіших версій
проходить через `migrate` перед тим, як бути прийнятим. (Див. також
допоміжні засоби для версіонованих налаштувань у `@omnitron-dev/prism/state`.)

## Доступність {#accessibility}

`@omnitron-dev/prism/accessibility` експортує симуляцію зору через
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` і
`getVisionModeStyles`. Див. [Доступність](./accessibility.md), щоб
ознайомитися з фактичним API та робочим процесом перевірки на рівні застосунку.

## Інтеграція з Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Готові прив'язки автентифікації та UI для застосунків, що взаємодіють із бекендом Titan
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

Точка входу `@omnitron-dev/prism/netron` також повторно експортує UI-компоненти стану з'єднання
та авторизації (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), клієнтські транспорти токенів (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), мідлвери помилок автентифікації (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`), `useNetronSensitiveQuery` (разом із `SensitiveQueryOptions`),
а також усі хуки `@omnitron-dev/netron-react` — див.
повний довідник хуків у [netron/react](../netron/react.md).

## CLI — бінарний файл `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI використовує шаблони з `templates/` (постачаються разом із
пакетом), а також схему в `registry.json` для метаданих
доступних компонентів.

## Найкращі практики {#best-practices}

- **Обирайте найменший рівень.** [`<DashboardBlock>`](./blocks.md)
  швидший, ніж складання з 12 компонентів, але обмежує
  вас своїм API пропсів. Переходьте на [`<DashboardLayout>`](./layouts.md)
  + компоненти, коли вам потрібна гнучкість.
- **Один `<PrismProvider>` на застосунок.** Кілька провайдерів створюють
  конфліктні контексти теми та дублюють правила `CssBaseline`.
- **Використовуйте оголошені точки входу.** Звертайтеся до [індексу API](../../reference/api-index.mdx);
  довільні шляхи до окремих компонентів не публікуються.
- **Використовуйте форми на основі схем.** [`<Field>` +
  `SchemaProvider`](./forms.md) забезпечує узгоджений UX без жодного
  шаблонного коду для кожного поля.
- **Відображайте помилки форми вбудовано за допомогою `<FormAlert>`**; залиште
  спливаючі сповіщення (`<Snackbar>`) для тимчасових фонових подій.
- **Використовуйте `createPrismStore` / `createPersistedStore` замість чистого
  Zustand** для будь-якого стану, що зберігається — допоміжні функції версіонованих налаштувань
  беруть на себе міграції.

### Додаткові посібники {#further-guides}

- [Стан і збереження](./state.md) — сховища, гідратація та міграції.
- [HTTP-клієнт](./http.md) — REST-запити, скасування та перехоплювачі.
- [CLI компонентів](./cli.md) — копіювання та підтримка локального вихідного коду компонентів.
- [Індекс API](../../reference/api-index.mdx) — усі оголошені публічні експорти.

## Дивіться також {#see-also}

- [Каталог компонентів](./components.md) — понад 50 віджетів із
  пропсами та прикладами
- [Блоки](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Макети](./layouts.md) — три оболонки застосунку
- [Тема](./theme.md) — палітра, типографіка, темний режим
- [Форми](./forms.md) — патерни форм із підтримкою схем
- [Каталог хуків](./hooks-catalog.md) — React-хуки
- [netron-browser](../netron/browser.md) — RPC-клієнт
- [netron-react](../netron/react.md) — React-хуки для RPC
- [Огляд фронтенду](../overview.md) — загальна картина трьох пакетів
