---
id: "ru/frontend/prism/state"
slug: "/ru/docs/frontend/prism/state"
title: "Состояние и сохранение данных"
description: "Локальные хранилища пользовательского интерфейса, сохраняемые настройки, миграции и граница с серверным состоянием."
locale: "ru"
canonicalId: "frontend/prism/state"
canonicalSha256: "98573e8437ba6b5e"
---

# Состояние и сохранение данных {#state-and-persistence}

Импортируйте фабрики хранилищ из `@omnitron-dev/prism/state`. Они оборачивают Zustand
с поддержкой обновлений через Immer, опциональным сохранением состояния и интеграцией с DevTools. Используйте
эти хранилища для локального состояния интерфейса. Результаты удалённых запросов храните в
[кэше запросов Netron](../netron/caching.md), который управляет правилами их обновления и
инвалидации.

## Выбор хранилища {#choose-a-store}

| Фабрика | Назначение | Сохранение состояния |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Панели, выделение и временные элементы управления | Отключено |
| `createPrismStore(initializer, options)` | Хранилище с явным выбором middleware | Включается через `options.persist` |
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

Вне React используйте методы `getState()` и `subscribe()` возвращённого хранилища.
Вызывайте функцию отписки при удалении потребителя.

## Встроенные хранилища {#built-in-stores}

| Хук | Зона ответственности |
| --- | --- |
| `useSettingsStore` | Настройки темы, плотность интерфейса, навигация и параметры приложения |
| `useThemeStore` | Автономное хранилище темы; не создавайте второй источник истины для дерева `PrismProvider` |
| `useUIStore` | Общее состояние интерфейса |
| `useAuthStore` | Локальное состояние отображения аутентификации |

Каждое хранилище также экспортирует псевдоним без префикса хука: `settingsStore`, `themeStore`,
`uiStore` и `authStore`. Для приложения на базе провайдера следуйте
[руководству по темам](./theme.md) и обновляйте `useSettingsStore`.
Состояние аутентификации в браузерном хранилище не обеспечивает контроль доступа на сервере;
для сеансов RPC используйте [провайдер аутентификации Netron](../netron/auth.md).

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

Фабрика с сохранением состояния перехватывает ошибки недоступности хранилища. Её миграция
по умолчанию сохраняет поля, имена и базовые структуры которых по-прежнему соответствуют
текущим значениям по умолчанию. При изменении доменной модели требуется явная миграция:
совпадение примитивных типов не гарантирует семантической совместимости.

Интерфейс `persist` включает `hasHydrated`, `rehydrate`, `clearStorage`,
`onHydrate`, `onFinishHydration`, `getOptions` и `setOptions`. Проверяйте
состояние гидратации перед рендерингом экрана, зависящего от настроек; удаляйте
слушатели гидратации при размонтировании.

Для структурированных миграций тот же подпуть экспортирует `runMigrations`,
`createVersionedStorage`, `createVersionedPersistOptions`,
`createMigration`, `createRenameMigration`, `createAddFieldMigration`,
`createRemoveFieldMigration` и `createTransformMigration`.
`validateMigrations` и `getMigrationInfo` помогают проверять цепочку миграций.
`exportSettings`, `importSettings`, `checkSettingsVersion`,
`clearSettings` и `createSettingsValidator` поддерживают импорт и восстановление
настроек. Актуальные сигнатуры каждой функции смотрите в [индексе API](../../reference/api-index.mdx).

## Серверный рендеринг и тесты {#server-rendering-and-tests}

Создавайте отдельные хранилища для каждого запроса на сервере; иначе изменяемое хранилище на уровне модуля
может разделять состояние пользователей между запросами. Сохранение в браузере
доступно только после гидратации. Отрисовывайте стабильное начальное состояние с обеих
сторон, а затем применяйте сохранённые настройки.

Тестируйте начальное состояние, действия, перезагрузку, обновление версии и недоступность
хранилища. Используйте изолированные ключи хранилища и сбрасывайте хранилища между тестами.
Никогда не помещайте пароли, приватные ключи или авторитетные решения о правах доступа
в сохраняемое хранилище пользовательского интерфейса.
