---
sidebar_position: 1
id: "uk/frontend/prism/index"
slug: "/uk/docs/frontend/prism"
title: "Огляд"
description: "Дизайн-система для продакшн-фронтендів на React — MUI v9 + Prism."
locale: "uk"
canonicalId: "frontend/prism/index"
canonicalSha256: "86229af82884b8ea"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> — це дизайн-система. Попередньо скомпоновані,
чутливі до теми компоненти та цілі UI-блоки для створення
продакшн-фронтендів на React — побудована на **MUI v9** + **React 19**,
інтегрована з **react-hook-form + zod**, готова до роботи з **Vite /
Next / Remix** із коробки.

```bash
pnpm add @omnitron-dev/prism
```

Для React Server Components розміщуйте провайдери та інтерактивні компоненти Prism на
клієнтській межі. Опубліковані UI-точки входу оголошують `"use client"`.
Серверно-нейтральні точки входу без `"use client"` (і без залежності від середовища виконання React або MUI) включають `@omnitron-dev/prism/http`,
`@omnitron-dev/prism/update-monitor` та
`@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Ідіоми React 19 + MUI v9"}
Prism використовує найновіші патерни обох бібліотек:

- **Без `forwardRef`** — React 19 передає `ref` через пропси
  напряму, тому кожен компонент приймає `ref` як звичайний проп.
- **API `slotProps`** — заміна у v9 для застарілих сімейств пропсів
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Уніфікований `<Grid>` із `size={{ xs, sm, md }}`** — скорочення
  `<Grid item xs={...}>` із v1 більше немає.
- **Класи позиції для згрупованих елементів керування** —
  `ToggleButtonGroup` та `ButtonGroup` позначають дочірні елементи класами
  `firstButton` / `middleButton` / `lastButton`; перевизначення теми
  націлюються на ці класи замість застарілого селектора сусідніх елементів
  `:not(:first-of-type)`.

Див. [Компоненти → Рефи (React 19)](./components.md#refs-react-19)
та [Компоненти → Slot-пропси MUI v9](./components.md#mui-v9-slot-props)
для шпаргалки з міграції на стороні споживача.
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

Оберіть рівень, що відповідає вашим потребам:

- [**Блоки**](./blocks.md) — скопіюйте `<DashboardBlock>`, заповніть
  слоти, випустіть екран.
- [**Макети**](./layouts.md) — керуйте маршрутизацією самостійно; використовуйте
  `<DashboardLayout>` як оболонку.
- [**Компоненти**](./components.md) — збирайте інтерфейс із `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Тема**](./theme.md) — палітра, типографіка, тіні,
  щільність, темний режим.
- [**Форми**](./forms.md) — форми, обізнані зі схемою, на базі `<Field>` +
  `SchemaProvider`.
- [**Каталог хуків**](./hooks-catalog.md) — усі 55 хуків React.
- [**Мапи**](./maps.md) — автономна мапа MapLibre, маркери,
  вибір точки та шар покриття.

## Експорти підшляхів {#subpath-exports}

Публічні підшляхи є явними експортами пакета з відповідними оголошеннями JavaScript і
TypeScript. Наприклад, доступні `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart` та `./components/map`.
Сам по собі каталог із вихідним кодом не створює публічного шляху імпорту; експортів
компонентів за шаблоном (wildcard) немає.

Іменовані імпорти з кореня або `./components` відкидають невикористані модулі компонентів.
Імпорт `Card` не залишає в бандлі редактор, мапи чи рушії діаграм. Обирайте
публічний підшлях, коли це робить межу лінивого завантаження маршруту чіткішою. Редактори,
мапи, дослідницькі документи та вибірники емодзі мають завантажуватися разом із маршрутами, які їх
використовують.

Імпортуйте задокументовані точки входу `styles.css` явно для компонентів, яким потрібен CSS;
ці стилі зберігають побічні ефекти та витримують продакшн-оптимізацію, тоді як
опубліковані оголошення `.d.ts` прибирають внутрішні імпорти CSS із побічними ефектами та
зберігають розширення типів сховища Immer для Zustand. Реєстрація локалей календаря залишається разом із його компонентом. CI збирає споживачів із
реального архіву пакета та перевіряє як видалення невикористаних залежностей, так і
збереження залежностей календаря, мапи та таблиць стилів. Запустіть
`pnpm check:packages` після збірки робочого простору (або `pnpm -F @omnitron-dev/prism run test:dist`,
щоб безпосередньо перевірити зібрані точки входу, статичні імпорти та бюджети байтів).
Оцінюйте фінальні чанки застосунку окремо: розмір залежить від вибраних
компонентів, peer-залежностей і меж маршрутів.


| Підшлях | Що експортує |
| ------- | ------------ |
| `@omnitron-dev/prism` | Іменовані імпорти з усього публічного API; невикористані модулі відкидаються |
| `@omnitron-dev/prism/ui` | Підібрані примітиви MUI v9 (118 експортів із обгортками `Select` та `TextField`, що скидають фокус), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar` та `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, палітра, типографіка, тіні, пресети, утиліти кольорів, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Спільні перевизначення фірмової теми Omnitron (`omnitronTheme`), токени та `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` і понад 45 семантичних іконок |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (приймає `muiLocale`), `<ProviderStack>`, комбінатори провайдерів (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), допоміжні засоби ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | Фіксований LTR `<PrismProvider>`, `<PrismThemeScript>`, `createPrismSsrThemeScope` та `usePrismContext` без включення `stylis-plugin-rtl` у бандл |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | Незалежні від роутера захисники маршрутів та допоміжні функції дозволів (`AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender`) |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Іменовані імпорти з каталогу компонентів (плюс 38 покомпонентних підшляхів у `/components/*` — див. [Каталог компонентів](./components.md#opt-in-component-imports) — і 5 підшляхів `styles.css` із побічними ефектами для `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` без бандлів вибірників дати/часу чи редактора |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Мапа MapLibre (ліниво завантажується з PMTiles під час монтування), маркери, шари (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) та пошук місць |
| `@omnitron-dev/prism/components/editor` | `<Editor>` із блоками коду з підсвічуванням синтаксису як окремий чанк |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` зі звичайними редагованими блоками коду — без граматик lowlight і вибору мови |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` лише для читання та `registerTipTapNode` без залежностей редактора |
| `@omnitron-dev/prism/components/markdown-view` | Санітизований рендерер Markdown + HTML `<MarkdownView>` без граматик підсвічування синтаксису |
| `@omnitron-dev/prism/components/emoji` | Рендерер гліфів `<Emoji>` без пошукового каталогу вибірника емодзі |
| `@omnitron-dev/prism/components/emoji-picker` | Лише `<EmojiPicker>` — набір даних становить ~80 кБ у gzip |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | Полегшена точка входу `<AdminDataTable>` (`< 26 KB`, без `FilterToolbar`, `TextField`/`Select` та валідації профілю іконок) |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Автономний індикатор статусу `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | Серверно-нейтральний `createUpdateMonitor` (без `"use client"`, без React або MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Серверно-нейтральні утиліти форматування десяткових чисел і сум монет (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Допоміжні засоби форм, обізнані зі схемою (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Усі 55 хуків React |
| `@omnitron-dev/prism/state` | Фабрика сховищ на основі Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Провайдер симуляції зору та елементи керування |
| `@omnitron-dev/prism/netron` | Уніфікований Netron RPC, типи обмеженого читання (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, захисники автентифікації, UI підключення (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), транспорти токенів і хуки |
| `@omnitron-dev/prism/http` | Серверно-нейтральні допоміжні засоби HTTP-запитів (`createHttpClient`, `http`; плюс тип `HttpClient`) |
| `@omnitron-dev/prism/cli` | Допоміжні засоби CLI (використовуються бінарним файлом `prism`) |

Tree-shaking працює для кожного підшляху — імпортуйте найменшу область видимості,
яку потребує ваш бандлер.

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

`<PrismProvider>` сам створює тему — вам не потрібно викликати
`createPrismTheme()` і передавати її туди, і немає жодного пропса `theme`,
куди її можна було б передати. Він зчитує сховище налаштувань (збережене, тому
власний вибір користувача зберігається після перезавантаження), використовує
`defaultSettings` для всього невстановленого, розв'язує `mode: 'system'`
відповідно до налаштувань ОС і викликає `createPrismTheme()` із
результатом. Консоль Omnitron передає `mode`, `preset` та
`direction` через цей інтерфейс налаштувань.

`defaultSettings` приймає `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` та
`navLayout`. Для виходу на рівень MUI використовуйте `themeOverrides`, який
об'єднується зі згенерованою темою; `config` містить конфігурацію, не пов'язану з темою.
`createPrismTheme()` експортується для створення
теми поза провайдером (автономне дерево MUI, знімковий тест), а не для передавання її назад усередину.

Окрім теми, провайдер налаштовує `CacheProvider` з Emotion,
`ThemeProvider` із MUI, `PrismContext`, `LocalizationProvider` для dayjs
(`dateAdapterLocale`, `dateLocaleText`), глобальні стилі фільтра зору та
`CssBaseline`. Він **не** монтує `<SnackbarProvider>` або
`<PrismIconProvider>` — монтуйте `<SnackbarProvider>` явно під час виклику
`useSnackbar()`, а `<PrismIconProvider>` — коли перевизначаєте сімейство семантичних іконок.

Для складніших застосунків використовуйте `<ProviderStack>` (або `composeProviders`,
`createProviderStack`, `conditionalProvider`, `filterProviders`,
`withProviderProps` із `@omnitron-dev/prism/core`), щоб акуратно нашаровувати кілька
провайдерів:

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

## Керування станом — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism постачає фабрики сховищ на основі Zustand (Immer + DevTools +
опціональне збереження в localStorage з коробки). Використовуйте
`createPrismStore` для загального стану та `createPersistedStore`
для збереженого стану з міграцією з урахуванням версії:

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

Для збережених налаштувань із міграціями передайте `version`
разом із колбеком `migrate` через параметри persist:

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
проходить через `migrate` перед тим, як бути прийнятим. (Див. також
допоміжні засоби версіонованих налаштувань у `@omnitron-dev/prism/state`.)

## Доступність {#accessibility}

`@omnitron-dev/prism/accessibility` експортує симуляцію зору через
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` та
`getVisionModeStyles`. Див. [Доступність](./accessibility.md) щодо
фактичної поверхні API та робочого процесу перевірки на рівні застосунку.

## Інтеграція з Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Попередньо налаштовані прив'язки автентифікації та UI для застосунків,
що взаємодіють із бекендом Titan через Netron:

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
стану з'єднання та авторизації (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), клієнтські транспорти токенів
(`BearerClientTokenTransport`, `CookieClientTokenTransport`,
`HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`),
middleware для обробки помилок автентифікації (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`) та React-хуки `useNetron*` (`useNetronQuery`,
`useNetronSensitiveQuery` із `SensitiveQueryOptions`,
`useNetronInfiniteQuery`, `useNetronMutation`, `useNetronSubscription`,
`useNetronService`, `createNetronServiceHook` — імпортуйте `useQueries`,
`LocalTokenStorage` та `MemoryTokenStorage` безпосередньо з
`@omnitron-dev/netron-react` або `@omnitron-dev/netron-browser`). Повний довідник
хуків дивіться в [netron/react](../netron/react.md).

## CLI — виконуваний файл `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI використовує шаблони з `templates/` (що постачаються разом із
пакетом), а також схему в `registry.json` для метаданих
доступних компонентів.

## Найкращі практики {#best-practices}

- **Обирайте найменший шар.** [`<DashboardBlock>`](./blocks.md)
  швидше підключити, ніж складати інтерфейс із 12 компонентів, але він
  обмежує вас власним prop API. Переходьте до [`<DashboardLayout>`](./layouts.md)
  + компонентів, коли вам потрібна гнучкість.
- **Один `<PrismProvider>` на застосунок.** Кілька провайдерів створюють
  конфліктні контексти теми та дублюють правила `CssBaseline`.
- **Використовуйте оголошені точки входу.** Звертайтеся до [індексу API](../../reference/api-index.mdx);
  довільні шляхи до окремих компонентів не публікуються.
- **Використовуйте форми на основі схем.** [`<Field>` +
  `SchemaProvider`](./forms.md) забезпечує узгоджений UX без
  шаблонного коду для кожного поля.
- **Відображайте помилки форм вбудовано за допомогою `<FormAlert>`**; спливні
  сповіщення (`<Snackbar>`) залиште для тимчасових фонових подій.
- **Використовуйте `createPrismStore` / `createPersistedStore` замість чистого
  Zustand** для будь-якого стану, що зберігається — допоміжні утиліти
  версіонованих налаштувань обробляють міграції.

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
