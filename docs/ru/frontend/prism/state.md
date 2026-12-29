---
id: "ru/frontend/prism/state"
slug: "/ru/docs/frontend/prism/state"
title: "Состояние и сохранение данных"
description: "Локальные UI-хранилища, сохраняемые настройки, миграции и граница с серверным состоянием."
locale: "ru"
canonicalId: "frontend/prism/state"
canonicalSha256: "e8c907bb68139eba"
---

# Состояние и сохранение данных {#state-and-persistence}

Импортируйте фабрики хранилищ из `@omnitron-dev/prism/state`. Они оборачивают Zustand, добавляя обновления через Immer, опциональное сохранение состояния и интеграцию с DevTools. Используйте эти хранилища для локального состояния интерфейса. Результаты удалённых запросов держите в [кэше запросов Netron](../netron/caching.md), который управляет правилами их обновления и инвалидации.

## Выбор хранилища {#choose-a-store}

| Фабрика | Назначение | Сохранение состояния |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Панели, выделение и временные элементы управления | Отключено |
| `createPrismStore(initializer, options)` | Хранилище с явным выбором middleware | Подключается через `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Настройки, сохраняющиеся после перезагрузки | Включено; предоставляет API `persist` |

```typescript
import { createUIStore } from '@omnitron-dev/prism/state';

interface Selection {
  selectedId: string | null;
  select: (id: string | null) => void;
}

export const useSelection = createUIStore<Selection>((set) => ({
  selectedId: null,
  select: (id) => set((state) => { state.selectedId = id; }),
}), 'selection');
```

Считывайте в компоненте минимально необходимый срез состояния:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

Вне React используйте методы `getState()` и `subscribe()` возвращённого хранилища. Вызывайте функцию отписки при удалении потребителя. Оберните любое хранилище в `createSelectors(store)`, чтобы автоматически сгенерировать типизированные хуки-селекторы `.use.<field>()`. По умолчанию `createPrismStore` добавляет к ключам сохранения префикс `prism-${name}`, если вы не переопределите ключ через `persist.name`; обратите также внимание, что `options.devtools` по умолчанию имеет значение `true` всегда, когда `typeof window !== 'undefined'` (включая production-сборки, если вы явно не задали `devtools: false`). Для сохраняемых хранилищ, возвращаемых `createPersistedStore`, при инициализации значений настроек по умолчанию вызывайте `store.initializeDefaults(defaults)` (например, `useSettingsStore.initializeDefaults(defaults)`) совместно с `getDefaultSettings()`.

## Встроенные хранилища {#built-in-stores}

| Хук | Назначение |
| --- | --- |
| `useSettingsStore` | Настройки темы, плотность интерфейса, `fontSize` (в диапазоне `12`–`20`), `sidebarCollapsed` (`setSidebarCollapsed` / `getSidebarCollapsed`), `tableRowsPerPage` (`setTableRowsPerPage` / `getTableRowsPerPage`), `updateSettings`, `reset` и `canReset` |
| `useThemeStore` | Автономное хранилище темы (`@deprecated`); не создавайте второй источник истины для дерева `PrismProvider` |
| `useUIStore` | Общее состояние интерфейса |
| `useAuthStore` | Локальное состояние отображения аутентификации (начинается со `status: 'loading'` и сохраняет только `{ status, sessionId }` через `partialize`) |

Каждое встроенное хранилище также экспортирует обёрнутое в `createSelectors(...)` хранилище с хуками — `settingsStore`, `themeStore`, `uiStore` и `authStore`, — предоставляя сгенерированные React-хуки-селекторы `.use.<field>()` наряду с `.getState()` и `.subscribe()` для использования вне React. В приложениях с провайдером следуйте [руководству по темам](./theme.md) и обновляйте `useSettingsStore`. Состояние аутентификации в браузерном хранилище не обеспечивает контроль доступа на сервере; для RPC-сессий используйте [провайдер аутентификации Netron](../netron/auth.md).

## Осознанное сохранение настроек {#persist-preferences-deliberately}

```typescript
import { createPersistedStore } from '@omnitron-dev/prism/state';

interface Preferences {
  compact: boolean;
  setCompact: (compact: boolean) => void;
}

export const usePreferences = createPersistedStore<Preferences>(
  (set) => ({
    compact: false,
    setCompact: (compact) => set((state) => { state.compact = compact; }),
  }),
  'preferences',
  { version: 1 },
);
```

Фабрика сохраняемого хранилища перехватывает ошибки недоступности хранилища. Её миграция по умолчанию сохраняет поля, имена и базовая структура которых по-прежнему соответствуют текущим значениям по умолчанию. При изменении доменной модели требуется явная миграция: совпадение примитивных типов не гарантирует семантической совместимости.

Интерфейс `persist` включает `hasHydrated`, `rehydrate`, `clearStorage`, `onHydrate`, `onFinishHydration`, `getOptions` и `setOptions`. Проверяйте завершение гидратации перед рендерингом экрана, зависящего от настроек; удаляйте слушатели гидратации при размонтировании.

Для структурированных миграций тот же подпуть экспортирует `runMigrations`, `createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`, `createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration` и `createTransformMigration`. Проверить цепочку миграций помогают `validateMigrations` и `getMigrationInfo`. Для импорта и восстановления настроек служат `exportSettings`, `importSettings`, `checkSettingsVersion`, `clearSettings` и `createSettingsValidator`. Актуальные сигнатуры каждой функции смотрите в [справочнике API](../../reference/api-index.mdx).

## Серверный рендеринг и тесты {#server-rendering-and-tests}

На сервере создавайте отдельные хранилища для каждого запроса; иначе изменяемое хранилище на уровне модуля может разделять пользовательское состояние между запросами. Сохранение в браузере становится доступно только после гидратации. Рендерите стабильное начальное состояние на обеих сторонах, а затем применяйте сохранённые настройки.

Тестируйте начальное состояние, действия, перезагрузку, обновление версии и недоступность хранилища. Используйте изолированные ключи хранения и сбрасывайте хранилища между тестами. Никогда не помещайте пароли, закрытые ключи или авторитетные решения о правах доступа в сохраняемое UI-хранилище.
