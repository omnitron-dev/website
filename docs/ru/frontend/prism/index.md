---
sidebar_position: 1
id: "ru/frontend/prism/index"
slug: "/ru/docs/frontend/prism"
title: "Обзор"
description: "Дизайн-система для продакшн React-фронтендов — MUI v9 + Prism."
locale: "ru"
canonicalId: "frontend/prism/index"
canonicalSha256: "7fb0161d9c03dbd3"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> — это дизайн-система. Готовые компоненты
с поддержкой тем и целые блоки интерфейса для создания
продакшн React-фронтендов — на базе **MUI v9** + **React 19**,
интегрированные с **react-hook-form + zod** и готовые к работе с **Vite /
Next / Remix** «из коробки».

```bash
pnpm add @omnitron-dev/prism
```

При использовании React Server Components размещайте провайдеры и интерактивные компоненты Prism на
клиентской границе. Опубликованные точки входа UI объявляют `"use client"`.
Для серверных HTTP-вызовов импортируйте `@omnitron-dev/prism/http` напрямую.

:::tip{title="Идиомы React 19 + MUI v9"}
Prism использует актуальные паттерны обоих базовых фреймворков:

- **Без `forwardRef`** — React 19 передаёт `ref` через пропсы
  напрямую, поэтому каждый компонент принимает `ref` как обычный проп.
- **API `slotProps`** — замена в v9 устаревших семейств пропсов
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Унифицированный `<Grid>` с `size={{ xs, sm, md }}`** — сокращённая запись
  `<Grid item xs={...}>` из v1 удалена.
- **Классы позиционирования для сгруппированных элементов управления** —
  `ToggleButtonGroup` и `ButtonGroup` помечают дочерние элементы классами
  `firstButton` / `middleButton` / `lastButton`; переопределения тем
  обращаются к этим классам вместо устаревшего селектора соседних элементов
  `:not(:first-of-type)`.

Шпаргалку по миграции на стороне потребителя см. в разделах [Компоненты → Refs (React 19)](./components.md#refs-react-19)
и [Компоненты → Пропсы слотов MUI v9](./components.md#mui-v9-slot-props).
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
  слоты и выпустите экран в продакшн.
- [**Макеты**](./layouts.md) — управляйте маршрутизацией самостоятельно; используйте
  `<DashboardLayout>` в качестве оболочки.
- [**Компоненты**](./components.md) — собирайте интерфейс из `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Тема**](./theme.md) — палитра, типографика, тени,
  плотность, тёмный режим.
- [**Формы**](./forms.md) — формы на основе схем с `<Field>` +
  `SchemaProvider`.
- [**Каталог хуков**](./hooks-catalog.md) — все 48 React-хуков.
- [**Карты**](./maps.md) — автономная карта MapLibre, маркеры,
  выбор точки и слой покрытия.

## Экспорты подпутей {#subpath-exports}

Публичные подпути — это явные экспорты пакета с соответствующими объявлениями JavaScript и
TypeScript. Например, доступны `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart` и `./components/map`.
Сам по себе каталог исходного кода не создаёт публичный путь импорта; экспортов компонентов
по маске (wildcard) нет.

Именованные импорты из корня или `./components` отбрасывают неиспользуемые модули компонентов.
Импорт `Card` не тянет за собой редактор, карты или движки графиков. Выбирайте
публичный подпуть, когда он делает границу ленивой загрузки маршрута более явной. Редакторы,
карты, исследовательские документы и палитры эмодзи должны загружаться вместе с маршрутами, которые их
используют.

Явно импортируйте документированные точки входа `styles.css` для компонентов, которым нужен CSS;
эти стили остаются с побочными эффектами (side-effectful) и сохраняются при продакшн-оптимизации. Регистрация локалей
календаря остаётся привязанной к своему компоненту. CI собирает потребителей из реального
архива пакета и проверяет как удаление неиспользуемых зависимостей, так и сохранение
зависимостей календаря, карт и таблиц стилей. Запустите `pnpm check:packages` после
сборки рабочего пространства, чтобы повторить эту проверку. Измеряйте итоговые чанки приложения отдельно:
размер зависит от выбранных компонентов, peer-зависимостей и границ маршрутов.


| Подпуть | Что экспортирует |
| ------- | ---------------- |
| `@omnitron-dev/prism` | Именованные импорты по всему публичному API; неиспользуемые модули отбрасываются |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, палитра, типографика, тени, пресеты |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, примитивы контекста |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>` |
| `@omnitron-dev/prism/components` | Именованные импорты из каталога компонентов |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable` |
| `@omnitron-dev/prism/components/map` | Карта MapLibre, маркеры, слои и поиск мест |
| `@omnitron-dev/prism/components/editor` | Только `<Editor>` в отдельном чанке |
| `@omnitron-dev/prism/components/emoji-picker` | Только `<EmojiPicker>` — размер набора данных составляет ~80 КБ (gzip) |
| `@omnitron-dev/prism/forms` | Вспомогательные утилиты для форм на основе схем |
| `@omnitron-dev/prism/hooks` | 48 React-хуков |
| `@omnitron-dev/prism/state` | Фабрика хранилищ на основе Zustand |
| `@omnitron-dev/prism/accessibility` | Провайдер и элементы управления симуляцией зрения |
| `@omnitron-dev/prism/netron` | Преднастроенные привязки авторизации и UI для Netron |
| `@omnitron-dev/prism/http` | Вспомогательные функции для HTTP-запросов |
| `@omnitron-dev/prism/cli` | Вспомогательные средства CLI (используются бинарным файлом `prism`) |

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
`createPrismTheme()` и передавать её вручную, и у него нет пропа `theme`,
куда её можно было бы передать. Он читает хранилище настроек (персистентное, поэтому
пользовательские предпочтения сохраняются после перезагрузки), использует
`defaultSettings` для незаданных параметров, разрешает `mode: 'system'`
в соответствии с настройками ОС и вызывает `createPrismTheme()` с полученным
результатом. Консоль Omnitron передаёт `mode`, `preset` и
`direction` через этот интерфейс настроек.

`defaultSettings` принимает `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` и
`navLayout`. Для тонкой настройки на уровне MUI используйте `themeOverrides`, который
сливается со сгенерированной темой; `config` содержит настройки, не относящиеся
к теме. Функция `createPrismTheme()` экспортируется для создания
темы вне провайдера (для автономного дерева MUI или snapshot-теста),
а не для передачи её обратно внутрь.

Помимо темы, провайдер настраивает `ThemeProvider` из MUI,
`CssBaseline`, хост уведомлений (snackbar), реестр иконок и
контекст локализации (`dateAdapterLocale`, `dateLocaleText`).

Для более сложных приложений используйте `<ProviderStack>`, чтобы аккуратно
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

Prism поставляет фабрики хранилищ на основе Zustand (со встроенными Immer + DevTools +
опциональным сохранением в localStorage). Используйте
`createPrismStore` для обычного состояния и `createPersistedStore`
для персистентного состояния с миграциями, учитывающими версию:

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

Для персистентных предпочтений с миграциями передайте `version`
и колбэк `migrate` в параметрах persist:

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

При увеличении `version` сохранённое состояние более старых версий
проходит через `migrate` перед применением. (См. также вспомогательные
функции версионированных настроек в `@omnitron-dev/prism/state`.)

## Доступность {#accessibility}

`@omnitron-dev/prism/accessibility` экспортирует симуляцию зрения через
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` и
`getVisionModeStyles`. Подробнее об актуальном API и процессе проверки на уровне
приложения см. в разделе [Доступность](./accessibility.md).

## Интеграция с Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Преднастроенные привязки авторизации и UI для приложений, взаимодействующих с бэкендом Titan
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

Привязки реэкспортируют хуки из `@omnitron-dev/netron-react` —
полный справочник по хукам см. в разделе [netron/react](../netron/react.md).

## CLI — бинарный файл `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI использует шаблоны из `templates/` (поставляются вместе с
пакетом) и схему в `registry.json` для метаданных доступных
компонентов.

## Лучшие практики {#best-practices}

- **Выбирайте минимальный уровень.** [`<DashboardBlock>`](./blocks.md)
  быстрее, чем сборка из 12 компонентов, но ограничивает
  вас своим API пропсов. Переходите на [`<DashboardLayout>`](./layouts.md)
  + компоненты, когда вам нужна гибкость.
- **Один `<PrismProvider>` на приложение.** Несколько провайдеров создают
  дублирующиеся хосты уведомлений и путаницу в контекстах тем.
- **Используйте объявленные точки входа.** Сверяйтесь с [индексом API](../../reference/api-index.mdx);
  произвольные пути к отдельным компонентам не публикуются.
- **Используйте формы на основе схем.** [`<Field>` +
  `SchemaProvider`](./forms.md) обеспечивают единообразный UX без
  шаблонного кода для каждого поля.
- **Отображайте ошибки форм встроенно через `<FormAlert>`**; оставьте
  всплывающие уведомления (`<Snackbar>`) для кратковременных фоновых событий.
- **Используйте `createPrismStore` / `createPersistedStore` вместо чистого
  Zustand** для любого персистентного состояния — вспомогательные функции версионированных настроек
  берут миграции на себя.

### Дополнительные руководства {#further-guides}

- [Состояние и персистентность](./state.md) — хранилища, гидратация и миграции.
- [HTTP-клиент](./http.md) — REST-запросы, отмена и перехватчики.
- [CLI компонентов](./cli.md) — копирование и поддержка локального исходного кода компонентов.
- [Индекс API](../../reference/api-index.mdx) — каждый объявленный публичный экспорт.

## Смотрите также {#see-also}

- [Каталог компонентов](./components.md) — более 50 виджетов с
  пропсами + примерами
- [Блоки](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Макеты](./layouts.md) — три оболочки приложения
- [Тема](./theme.md) — палитра, типографика, тёмный режим
- [Формы](./forms.md) — паттерны форм на основе схем
- [Каталог хуков](./hooks-catalog.md) — React-хуки
- [netron-browser](../netron/browser.md) — RPC-клиент
- [netron-react](../netron/react.md) — React-хуки для RPC
- [Обзор фронтенда](../overview.md) — общая картина из трёх пакетов
