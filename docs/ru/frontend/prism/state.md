---
id: "ru/frontend/prism/state"
slug: "/ru/docs/frontend/prism/state"
title: "Состояние и сохранение"
description: "Локальные хранилища UI, сохраняемые настройки, миграции и граница с серверным состоянием."
locale: "ru"
canonicalId: "frontend/prism/state"
canonicalSha256: "abd74771073f6eff"
---

# Состояние и сохранение {#state-and-persistence}

Импортируйте фабрики хранилищ из `@omnitron-dev/prism/state`. Они оборачивают Zustand
обновлениями через Immer, опциональным сохранением состояния и интеграцией с DevTools. Используйте
эти хранилища для локального состояния интерфейса. Результаты удалённых запросов храните в
[кэше запросов Netron](../netron/caching.md), который отвечает за правила их обновления и
инвалидации.

## Выбор хранилища {#choose-a-store}

| Фабрика | Назначение | Сохранение |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Панели, выделение и временные элементы управления | Отключено |
| `createPrismStore(initializer, options)` | Хранилище с явным выбором middleware | Включается через `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Настройки, сохраняющиеся между перезагрузками | Включено; предоставляет API `persist` |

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
Вызывайте функцию отписки при уничтожении потребителя. Оберните любое хранилище
в `createSelectors(store)`, чтобы автоматически сгенерировать типизированные хуки-селекторы `.use.<field>()`.
`createPrismStore` автоматически добавляет префикс `prism-${name}` к ключам сохранения;
используйте `PersistedStore.initializeDefaults(defaults)` и `getDefaultSettings()`
при инициализации значений настроек по умолчанию.

## Встроенные хранилища {#built-in-stores}

| Хук | Ответственность |
| --- | --- |
| `useSettingsStore` | Настройки темы, плотность интерфейса, навигация и параметры приложения |
| `useThemeStore` | Отдельное хранилище темы; не создавайте второй источник истины для дерева `PrismProvider` |
| `useUIStore` | Общее состояние интерфейса |
| `useAuthStore` | Локальное состояние отображения аутентификации |

Для каждого из них также экспортируется псевдоним без префикса хука: `settingsStore`, `themeStore`,
`uiStore` и `authStore`. Для приложения с провайдером следуйте
[руководству по темам](./theme.md) и обновляйте `useSettingsStore`.
Состояние аутентификации в браузерном хранилище не обеспечивает контроль доступа на сервере;
используйте [провайдер аутентификации Netron](../netron/auth.md) для RPC-сессий.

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

Фабрика с сохранением перехватывает ошибки недоступности хранилища. Её миграция
по умолчанию сохраняет поля, имена и базовые формы которых всё ещё соответствуют
текущим значениям по умолчанию. При изменении доменной модели требуется явная миграция:
совпадение примитивных типов не гарантирует семантической совместимости.

Интерфейс `persist` включает `hasHydrated`, `rehydrate`, `clearStorage`,
`onHydrate`, `onFinishHydration`, `getOptions` и `setOptions`. Проверяйте
завершение гидратации перед рендерингом экрана, зависящего от настроек; удаляйте
слушателей гидратации при размонтировании.

Для структурированных миграций из того же подпути экспортируются `runMigrations`,
`createVersionedStorage`, `createVersionedPersistOptions`,
`createMigration`, `createRenameMigration`, `createAddFieldMigration`,
`createRemoveFieldMigration` и `createTransformMigration`.
Функции `validateMigrations` и `getMigrationInfo` помогают проверить цепочку миграций.
`exportSettings`, `importSettings`, `checkSettingsVersion`,
`clearSettings` и `createSettingsValidator` поддерживают импорт и восстановление настроек.
Актуальные сигнатуры каждого метода смотрите в [справочнике API](../../reference/api-index.mdx).

## Серверный рендеринг и тестирование {#server-rendering-and-tests}

Создавайте отдельные хранилища на каждый запрос на сервере; иначе изменяемое хранилище
уровня модуля может разделять состояние пользователей между запросами. Браузерное сохранение
доступно только после гидратации. Рендерите стабильное начальное состояние на обеих
сторонах, а затем применяйте сохранённые настройки.

Тестируйте начальное состояние, действия, перезагрузку, обновление версии и недоступность
хранилища. Используйте изолированные ключи хранения и сбрасывайте хранилища между тестами.
Никогда не помещайте пароли, приватные ключи или авторитетные решения о правах доступа
в сохраняемое UI-хранилище.
