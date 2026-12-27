---
sidebar_position: 1
id: "uk/frontend/prism/index"
slug: "/uk/docs/frontend/prism"
title: "Огляд"
description: "Дизайн-система для продакшн-фронтендів на React — MUI v9 + Prism."
locale: "uk"
canonicalId: "frontend/prism/index"
canonicalSha256: "7fb0161d9c03dbd3"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> — це дизайн-система: готові тематизовані компоненти та цілі UI-блоки для створення продакшн-фронтендів на React, побудовані на базі **MUI v9** + **React 19**, інтегровані з **react-hook-form + zod** і готові до роботи з **Vite / Next / Remix** з коробки.

```bash
pnpm add @omnitron-dev/prism
```

Для React Server Components розміщуйте провайдери та інтерактивні компоненти Prism на клієнтській межі. Опубліковані UI-точки входу оголошують `"use client"`. Для серверних HTTP-викликів імпортуйте `@omnitron-dev/prism/http` напряму.

:::tip{title="Ідіоми React 19 + MUI v9"}
Prism використовує найновіші патерни з обох апстрімів:

- **Без `forwardRef`** — React 19 передає `ref` безпосередньо через пропси, тож кожен компонент приймає `ref` як звичайний пропс.
- **`slotProps` API** — заміна у v9 для застарілих сімейств `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}`.
- **Уніфікований `<Grid>` із `size={{ xs, sm, md }}`** — скорочення `<Grid item xs={...}>` з v1 більше немає.
- **Класи позиції для згрупованих елементів керування** — `ToggleButtonGroup` і `ButtonGroup` позначають дочірні елементи класами `firstButton` / `middleButton` / `lastButton`; перевизначення теми націлюються на ці класи замість застарілого селектора сусідів `:not(:first-of-type)`.

Дивіться [Компоненти → Рефи (React 19)](./components.md#refs-react-19) та [Компоненти → Слот-пропси MUI v9](./components.md#mui-v9-slot-props) як шпаргалку з міграції на стороні споживача.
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

Обирайте рівень, який відповідає вашим потребам:

- [**Блоки**](./blocks.md) — скопіюйте `<DashboardBlock>`, заповніть слоти та випустіть екран.
- [**Макети**](./layouts.md) — керуйте маршрутизацією самостійно; використовуйте `<DashboardLayout>` як оболонку.
- [**Компоненти**](./components.md) — складайте інтерфейс із `<Card>` / `<Table>` / `<Drawer>`.
- [**Тема**](./theme.md) — палітра, типографіка, тіні, щільність, темний режим.
- [**Форми**](./forms.md) — форми на основі схем із `<Field>` + `SchemaProvider`.
- [**Каталог хуків**](./hooks-catalog.md) — усі 48 React-хуків.
- [**Карти**](./maps.md) — автономна карта MapLibre, маркери, вибір точки та шар покриття.

## Експорти підшляхів {#subpath-exports}

Публічні підшляхи — це явні експорти пакета з відповідними оголошеннями JavaScript і TypeScript. Наприклад, доступні `./components/card`, `./components/table`, `./components/tabs`, `./components/chart` і `./components/map`. Каталог вихідного коду сам по собі не створює публічного шляху імпорту; групових (wildcard) експортів компонентів немає.

Іменовані імпорти з кореня або `./components` відкидають невикористані модулі компонентів. Імпорт `Card` не тягне за собою редактор, карти чи рушії діаграм. Обирайте публічний підшлях, коли це робить межу лінивого завантаження маршруту чіткішою. Редактори, карти, дослідницькі документи та вибірники емодзі мають завантажуватися разом із маршрутами, які їх використовують.

Явно імпортуйте задокументовані файли `styles.css` для компонентів, яким потрібен CSS; ці стилі зберігають побічні ефекти та виживають після продакшн-оптимізації. Реєстрація локалей календаря залишається прив'язаною до його компонента. CI збирає споживачів із реального архіву пакета та перевіряє як видалення невикористаних залежностей, так і збереження залежностей календаря, карти та таблиць стилів. Запустіть `pnpm check:packages` після збірки робочого простору, щоб повторити цю перевірку. Оцінюйте фінальні чанки застосунку окремо: їхній розмір залежить від обраних компонентів, peer-залежностей і меж маршрутів.


| Підшлях | Що експортує |
| ------- | --------------- |
| `@omnitron-dev/prism` | Іменовані імпорти з усього публічного API; невикористані модулі відкидаються |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, палітра, типографіка, тіні, пресети |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, примітиви контексту |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>` |
| `@omnitron-dev/prism/components` | Іменовані імпорти з каталогу компонентів |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable` |
| `@omnitron-dev/prism/components/map` | Карта MapLibre, маркери, шари та пошук місць |
| `@omnitron-dev/prism/components/editor` | Лише `<Editor>` як окремий чанк |
| `@omnitron-dev/prism/components/emoji-picker` | Лише `<EmojiPicker>` — набір даних важить ~80 кБ gz |
| `@omnitron-dev/prism/forms` | Допоміжні засоби для форм на основі схем |
| `@omnitron-dev/prism/hooks` | 48 React-хуків |
| `@omnitron-dev/prism/state` | Фабрика сховищ на базі Zustand |
| `@omnitron-dev/prism/accessibility` | Провайдер симуляції зору та елементи керування |
| `@omnitron-dev/prism/netron` | Попередньо налаштовані прив'язки автентифікації та UI для Netron |
| `@omnitron-dev/prism/http` | Допоміжні функції для HTTP-запитів |
| `@omnitron-dev/prism/cli` | Допоміжні утиліти CLI (використовуються бінарним файлом `prism`) |

Tree-shaking працює для кожного підшляху — імпортуйте найменшу область, потрібну вашому бандлеру.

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

`<PrismProvider>` створює тему самостійно — ви не викликаєте `createPrismTheme()` і не передаєте її вручну, та й самого пропса `theme` немає. Провайдер зчитує сховище налаштувань (персистентне, тому власний вибір користувача зберігається після перезавантаження), підставляє значення з `defaultSettings` для всього, що не задано, визначає `mode: 'system'` відповідно до налаштувань ОС і викликає `createPrismTheme()` із результатом. Консоль Omnitron передає `mode`, `preset` і `direction` через цей інтерфейс налаштувань.

`defaultSettings` приймає `mode`, `preset`, `direction`, `primaryColor`, `contrast`, `fontSize`, `fontFamily` і `navLayout`. Для виходу на рівень MUI використовуйте `themeOverrides`, який зливається зі згенерованою темою; `config` містить налаштування, що не стосуються теми. `createPrismTheme()` експортується для створення теми поза провайдером (окреме дерево MUI, снепшот-тест), а не для передачі теми назад у провайдер.

Окрім теми, провайдер налаштовує `ThemeProvider` із MUI, `CssBaseline`, хост сповіщень (snackbar), реєстр іконок і контекст локалізації (`dateAdapterLocale`, `dateLocaleText`).

Для складніших застосунків використовуйте `<ProviderStack>`, щоб охайно нашаровувати кілька провайдерів:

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

Prism постачає фабрики сховищ на базі Zustand (із вбудованими Immer + DevTools + опціональною персистентністю в localStorage). Використовуйте `createPrismStore` для загального стану та `createPersistedStore` для персистентного стану з міграцією на основі версій:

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

Для персистентних налаштувань із міграціями передайте `version` разом із функцією зворотного виклику `migrate` через опції персистентності:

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

Коли ви збільшуєте `version`, збережений стан зі старіших версій проходить через `migrate` перед тим, як буде застосований. (Дивіться також допоміжні утиліти версіонованих налаштувань у `@omnitron-dev/prism/state`.)

## Доступність {#accessibility}

`@omnitron-dev/prism/accessibility` експортує симуляцію зору через `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` та `getVisionModeStyles`. Дивіться [Доступність](./accessibility.md), щоб ознайомитися з фактичним API та процесом перевірки на рівні застосунку.

## Інтеграція з Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Попередньо налаштовані прив'язки автентифікації + UI для застосунків, що взаємодіють із бекендом Titan через Netron:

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

Ці прив'язки повторно експортують хуки з `@omnitron-dev/netron-react` — дивіться [netron/react](../netron/react.md) для повного довідника хуків.

## CLI — бінарний файл `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI використовує шаблони з `templates/` (постачаються в комплекті з пакетом), а також схему в `registry.json` для отримання метаданих доступних компонентів.

## Найкращі практики {#best-practices}

- **Обирайте найменший рівень.** [`<DashboardBlock>`](./blocks.md) швидший, ніж компонування з 12 компонентів, але обмежує вас своїм API пропсів. Спускайтеся до [`<DashboardLayout>`](./layouts.md) + компонентів, коли потрібна гнучкість.
- **Один `<PrismProvider>` на застосунок.** Кілька провайдерів створюють дубльовані хости сповіщень і плутають контексти теми.
- **Використовуйте оголошені точки входу.** Звіряйтеся з [індексом API](../../reference/api-index.mdx); довільні шляхи для окремих компонентів не публікуються.
- **Використовуйте форми на основі схем.** [`<Field>` + `SchemaProvider`](./forms.md) забезпечує узгоджений UX без шаблонного коду для кожного поля.
- **Відображайте помилки форм вбудовано за допомогою `<FormAlert>`**; залиште спливні сповіщення (`<Snackbar>`) для тимчасових фонових подій.
- **Обирайте `createPrismStore` / `createPersistedStore` замість чистого Zustand** для будь-якого персистентного стану — допоміжні утиліти версіонованих налаштувань беруть на себе міграції.

### Подальші посібники {#further-guides}

- [Стан і персистентність](./state.md) — сховища, гідратація та міграції.
- [HTTP-клієнт](./http.md) — REST-запити, скасування та перехоплювачі.
- [CLI компонентів](./cli.md) — копіювання та підтримка локального вихідного коду компонентів.
- [Індекс API](../../reference/api-index.mdx) — кожен оголошений публічний експорт.

## Дивіться також {#see-also}

- [Каталог компонентів](./components.md) — понад 50 віджетів із пропсами та прикладами
- [Блоки](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Макети](./layouts.md) — три оболонки застосунку
- [Тема](./theme.md) — палітра, типографіка, темний режим
- [Форми](./forms.md) — патерни форм на основі схем
- [Каталог хуків](./hooks-catalog.md) — React-хуки
- [netron-browser](../netron/browser.md) — RPC-клієнт
- [netron-react](../netron/react.md) — React-хуки для RPC
- [Огляд фронтенду](../overview.md) — загальна картина трьох пакетів
