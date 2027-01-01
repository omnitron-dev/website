---
sidebar_position: 1
id: "uk/frontend/prism/index"
slug: "/uk/docs/frontend/prism"
title: "Огляд"
description: "Дизайн-система для продакшн-фронтендів на React — MUI v9 + Prism."
locale: "uk"
canonicalId: "frontend/prism/index"
canonicalSha256: "beaba08a677f4527"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> — це дизайн-система. Попередньо скомпоновані,
чутливі до теми компоненти та цілі UI-блоки для створення продакшн-фронтендів
на React — побудовані на **MUI v9** + **React 19**, інтегровані з
**react-hook-form + zod** і готові до роботи з **Vite / Next / Remix**
«з коробки».

```bash
pnpm add @omnitron-dev/prism
```

Для React Server Components розміщуйте провайдери та інтерактивні компоненти
Prism на межі клієнта. Опубліковані UI-точки входу оголошують `"use client"`.
Серверно-нейтральні точки входу без `"use client"` (і без залежності від
середовища виконання React або MUI) включають `@omnitron-dev/prism/http`,
`@omnitron-dev/prism/update-monitor` та
`@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Ідіоми React 19 + MUI v9"}
Prism використовує найновіші патерни обох бібліотек:

- **Без `forwardRef`** — React 19 передає `ref` через пропси
  безпосередньо, тому кожен компонент приймає `ref` як звичайний проп.
- **API `slotProps`** — заміна у v9 для застарілих сімейств пропсів
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Уніфікований `<Grid>` із `size={{ xs, sm, md }}`** — скорочення
  `<Grid item xs={...}>` із v1 більше не використовується.
- **Класи позиції для згрупованих елементів керування** —
  `ToggleButtonGroup` та `ButtonGroup` позначають дочірні елементи класами
  `firstButton` / `middleButton` / `lastButton`; перевизначення теми
  спрямовуються на ці класи замість застарілого селектора сусідніх елементів
  `:not(:first-of-type)`.

Дивіться [Компоненти → Refs (React 19)](./components.md#refs-react-19)
та [Компоненти → Слот-пропси MUI v9](./components.md#mui-v9-slot-props),
щоб ознайомитися зі шпаргалкою міграції на стороні споживача.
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
- [**Форми**](./forms.md) — форми з підтримкою схем на базі `<Field>` +
  `SchemaProvider`.
- [**Каталог хуків**](./hooks-catalog.md) — усі 55 React-хуків.
- [**Мапи**](./maps.md) — автономна мапа MapLibre, маркери,
  вибір точок і шар покриття.

## Експорти підшляхів {#subpath-exports}

Публічні підшляхи — це явні експорти пакета з відповідними оголошеннями
JavaScript і TypeScript. Наприклад, доступні `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart` та `./components/map`.
Сам по собі каталог вихідного коду не створює публічного шляху імпорту;
експорти компонентів за шаблоном (wildcard) відсутні.

Іменовані імпорти з кореня пакета або `./components` відкидають невикористані
модулі компонентів. Імпорт `Card` не тягне за собою редактор, мапи чи рушії
діаграм. Обирайте публічний підшлях, коли це робить межу лінивого завантаження
маршруту чіткішою. Редактори, мапи, дослідницькі документи та вибірники емодзі
варто завантажувати разом із тими маршрутами, які їх використовують.

Імпортуйте задокументовані точки входу `styles.css` явно для компонентів, яким
потрібен CSS; ці стилі зберігають побічні ефекти й не видаляються під час
продакшн-оптимізації, тоді як опубліковані оголошення `.d.ts` прибирають
внутрішні CSS-імпорти з побічними ефектами та зберігають розширення типів
сховища Immer у Zustand. Реєстрація локалі календаря залишається прив'язаною
до відповідного компонента. CI збирає споживачів із реального архіву пакета й
перевіряє як видалення невикористаних залежностей, так і збереження залежностей
календаря, мапи та таблиць стилів. Запустіть `pnpm check:packages` після збірки
робочого простору (або `pnpm -F @omnitron-dev/prism run test:dist`, щоб
безпосередньо перевірити зібрані точки входу, статичні імпорти та бюджети
розміру в байтах). Вимірюйте фінальні чанки застосунку окремо: їхній розмір
залежить від обраних компонентів, peer-залежностей і меж маршрутів.


| Підшлях | Що експортує |
| ------- | ------------ |
| `@omnitron-dev/prism` | Іменовані імпорти з усього публічного API; невикористані модулі відкидаються |
| `@omnitron-dev/prism/ui` | Відібрані примітиви MUI v9 (118 експортів), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar` та `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, палітра, типографіка, тіні, пресети, утиліти кольорів, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Спільні перевизначення брендової теми Omnitron (`omnitronTheme`), токени та `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` і понад 45 семантичних іконок |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (приймає `muiLocale`), `<ProviderStack>`, комбінатори провайдерів (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA-допоміжні засоби (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | Фіксований LTR `<PrismProvider>`, `<PrismThemeScript>`, `createPrismSsrThemeScope` та `usePrismContext` без бандлінгу `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | Окремі представлення автентифікації (`AuthView`, `LoginView`, `RegisterView`, `ForgotPasswordView`, `ResetPasswordView`) |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Іменовані імпорти з каталогу компонентів (плюс 38 покомпонентних підшляхів у `/components/*` — див. [Каталог компонентів](./components.md#opt-in-component-imports) — та 5 підшляхів `styles.css` із побічними ефектами для `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` без бандлів вибірників дати/часу або редактора |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Мапа MapLibre (ліниво завантажується з PMTiles при монтуванні), маркери, шари (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) та пошук місць |
| `@omnitron-dev/prism/components/editor` | `<Editor>` із блоками коду з підсвічуванням синтаксису у власному чанку |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` зі звичайними редагованими блоками коду — не включає граматики lowlight і вибірник мови |
| `@omnitron-dev/prism/components/tiptap-renderer` | Доступний лише для читання `<TipTapRenderer>` та `registerTipTapNode` без залежностей редактора |
| `@omnitron-dev/prism/components/markdown-view` | Санітизований рендерер Markdown + HTML `<MarkdownView>` без граматик підсвічування синтаксису |
| `@omnitron-dev/prism/components/emoji` | Рендерер гліфів `<Emoji>` без каталогу пошуку вибірника емодзі |
| `@omnitron-dev/prism/components/emoji-picker` | Лише `<EmojiPicker>` — набір даних становить ~80 КБ (gz) |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` без повної панелі інструментів фільтрації та barrel-файлу іконок |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Окрема позначка статусу `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | Серверно-нейтральний `createUpdateMonitor` (без `"use client"`, без React чи MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Серверно-нейтральні утиліти форматування десяткових чисел і сум монет (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Допоміжні засоби для форм із підтримкою схем (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Усі 55 React-хуків |
| `@omnitron-dev/prism/state` | Фабрика сховищ на базі Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Провайдер симуляції зору та елементи керування |
| `@omnitron-dev/prism/netron` | Уніфікований Netron RPC, типи обмеженого читання (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, гарди автентифікації, UI підключення (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), транспорти токенів та хуки |
| `@omnitron-dev/prism/http` | Серверно-нейтральні допоміжні засоби HTTP-фетчера (`createHttpClient`, `http`; а також тип `HttpClient`) |
| `@omnitron-dev/prism/cli` | Допоміжні засоби CLI (використовуються бінарником `prism`) |

Tree-shaking працює для кожного підшляху — імпортуйте найменшу область
видимості, яка потрібна вашому бандлеру.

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

`<PrismProvider>` створює тему самостійно — вам не потрібно викликати
`createPrismTheme()` і передавати її, та й немає жодного пропса `theme`,
куди її можна було б передати. Він зчитує сховище налаштувань (збережене
постійно, тож вибір користувача зберігається після перезавантаження),
використовує `defaultSettings` як запасні значення для всього не заданого,
визначає `mode: 'system'` відповідно до налаштувань ОС і викликає
`createPrismTheme()` із отриманим результатом. Консоль Omnitron передає
`mode`, `preset` та `direction` через цей інтерфейс налаштувань.

`defaultSettings` приймає `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` та
`navLayout`. Для виходу на рівень MUI використовуйте `themeOverrides`, який
зливається зі згенерованою темою; `config` містить конфігурацію, що не
стосується теми. `createPrismTheme()` експортується для побудови теми поза
провайдером (окреме дерево MUI, знімковий тест), а не для передачі її назад
у провайдер.

Окрім теми, провайдер налаштовує `CacheProvider` з Emotion, `ThemeProvider`
з MUI, `PrismContext`, `LocalizationProvider` для dayjs
(`dateAdapterLocale`, `dateLocaleText`), глобальні стилі фільтра зору та
`CssBaseline`. Він **не** монтує `<SnackbarProvider>` або
`<PrismIconProvider>` — монтуйте `<SnackbarProvider>` явно під час виклику
`useSnackbar()`, а `<PrismIconProvider>` — при перевизначенні сімейства
семантичних іконок.

Для складніших застосунків використовуйте `<ProviderStack>` (або `composeProviders`,
`createProviderStack`, `conditionalProvider`, `filterProviders`,
`withProviderProps` з `@omnitron-dev/prism/core`), щоб акуратно нашаровувати
кілька провайдерів:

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

Prism постачає фабрики сховищ на основі Zustand (із вбудованими
Immer + DevTools + опціональним збереженням у localStorage). Використовуйте
`createPrismStore` для загального стану та `createPersistedStore`
для збережуваного стану з міграцією на основі версій:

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
разом із колбеком `migrate` через параметри персистенції:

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
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` та
`getVisionModeStyles`. Дивіться [Доступність](./accessibility.md), щоб
дізнатися про фактичний API та робочий процес перевірки на рівні застосунку.

## Інтеграція з Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Готові прив'язки автентифікації та інтерфейсу користувача для застосунків,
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

Точка входу `@omnitron-dev/prism/netron` також реекспортує UI-компоненти
стану з'єднання та авторизації (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), клієнтські транспорти токенів (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), проміжне ПЗ для обробки помилок автентифікації (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`) та React-хуки `useNetron*` (`useNetronQuery`,
`useNetronSensitiveQuery` із `SensitiveQueryOptions`,
`useNetronInfiniteQuery`, `useNetronMutation`, `useNetronSubscription`,
`useNetronService`, `createNetronServiceHook` — імпортуйте `useQueries`,
`LocalTokenStorage` і `MemoryTokenStorage` напряму з `@omnitron-dev/netron-react`
або `@omnitron-dev/netron-browser`). Повний довідник щодо хуків див. у
[netron/react](../netron/react.md).

## CLI — виконуваний файл `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI використовує шаблони з каталогу `templates/` (постачається разом із
пакетом), а також схему в `registry.json` для отримання метаданих доступних
компонентів.

## Найкращі практики {#best-practices}

- **Обирайте найменший достатній рівень.** Використати [`<DashboardBlock>`](./blocks.md)
  швидше, ніж складати його з 12 компонентів, але це обмежує
  вас його API пропсів. Переходьте на [`<DashboardLayout>`](./layouts.md)
  + окремі компоненти, коли вам потрібна гнучкість.
- **Один `<PrismProvider>` на застосунок.** Кілька провайдерів створюють
  конфліктні контексти теми та дублюють правила `CssBaseline`.
- **Використовуйте оголошені точки входу.** Звертайтеся до [індексу API](../../reference/api-index.mdx);
  довільні шляхи до окремих компонентів не публікуються.
- **Використовуйте форми на основі схем.** [`<Field>` +
  `SchemaProvider`](./forms.md) забезпечує узгоджений UX без
  шаблонного коду для кожного поля.
- **Відображайте помилки форм вбудовано за допомогою `<FormAlert>`**; залиште
  спливні сповіщення (`<Snackbar>`) для тимчасових фонових подій.
- **Надавайте перевагу `createPrismStore` / `createPersistedStore` замість чистого
  Zustand** для будь-якого стану, що зберігається постійно — допоміжні засоби для
  версіонованих налаштувань беруть на себе міграції.

### Додаткові посібники {#further-guides}

- [Стан і персистентність](./state.md) — сховища, гідратація та міграції.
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
- [Форми](./forms.md) — шаблони форм із підтримкою схем
- [Каталог хуків](./hooks-catalog.md) — React-хуки
- [netron-browser](../netron/browser.md) — RPC-клієнт
- [netron-react](../netron/react.md) — React-хуки для RPC
- [Огляд фронтенду](../overview.md) — загальна картина трьох пакетів
