---
id: "uk/frontend/prism/state"
slug: "/uk/docs/frontend/prism/state"
title: "Стан і персистентність"
description: "Локальні UI-сховища, збережені налаштування, міграції та межа із серверним станом."
locale: "uk"
canonicalId: "frontend/prism/state"
canonicalSha256: "abd74771073f6eff"
---

# Стан і персистентність {#state-and-persistence}

Імпортуйте фабрики сховищ із `@omnitron-dev/prism/state`. Вони обгортають Zustand із підтримкою оновлень Immer, опційної персистентності та інтеграції з DevTools. Використовуйте ці сховища для локального стану інтерфейсу. Результати віддалених запитів тримайте в [кеші запитів Netron](../netron/caching.md), який відповідає за правила їхнього оновлення та інвалідації.

## Вибір сховища {#choose-a-store}

| Фабрика | Призначення | Персистентність |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Панелі, виділення та тимчасові елементи керування | Вимкнено |
| `createPrismStore(initializer, options)` | Сховище з явним вибором middleware | Увімкнення через `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Налаштування, які зберігаються після перезавантаження | Увімкнено; надає API `persist` |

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

Зчитуйте в компоненті найменший потрібний зріз:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

Поза межами React використовуйте методи `getState()` і `subscribe()` повернутого сховища. Викликайте функцію відписки, коли споживач припиняє роботу. Обгорніть будь-яке сховище викликом `createSelectors(store)`, щоб автоматично згенерувати типізовані хуки-селектори `.use.<field>()`. `createPrismStore` автоматично додає префікс `prism-${name}` до ключів збереження; використовуйте `PersistedStore.initializeDefaults(defaults)` і `getDefaultSettings()` під час ініціалізації початкових налаштувань за замовчуванням.

## Вбудовані сховища {#built-in-stores}

| Хук | Відповідальність |
| --- | --- |
| `useSettingsStore` | Налаштування теми, щільності інтерфейсу, навігації та параметри застосунку |
| `useThemeStore` | Окреме сховище теми; не створюйте друге джерело істини для дерева `PrismProvider` |
| `useUIStore` | Спільний стан інтерфейсу |
| `useAuthStore` | Локальний стан відображення автентифікації |

Кожне з них також експортує псевдонім, що не є хуком: `settingsStore`, `themeStore`, `uiStore` та `authStore`. Для застосунку з провайдером дотримуйтеся [посібника з теми](./theme.md) й оновлюйте `useSettingsStore`. Стан автентифікації у браузерному сховищі не забезпечує контроль доступу на сервері; для RPC-сесій використовуйте [провайдер автентифікації Netron](../netron/auth.md).

## Усвідомлене збереження налаштувань {#persist-preferences-deliberately}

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

Фабрика персистентного сховища перехоплює помилки недоступного сховища. Її міграція за замовчуванням зберігає поля, імена та базова структура яких досі відповідають поточним значенням за замовчуванням. Змінена доменна модель потребує явної міграції: збіг примітивних типів не гарантує семантичної сумісності.

Інтерфейс `persist` містить методи `hasHydrated`, `rehydrate`, `clearStorage`, `onHydrate`, `onFinishHydration`, `getOptions` і `setOptions`. Перевіряйте завершення гідратації перед рендерингом екрана, що залежить від налаштувань; видаляйте слухачів гідратації під час розмонтування.

Для структурованих міграцій цей самий підшлях експортує `runMigrations`, `createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`, `createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration` та `createTransformMigration`. `validateMigrations` і `getMigrationInfo` допомагають перевірити ланцюжок міграцій. `exportSettings`, `importSettings`, `checkSettingsVersion`, `clearSettings` і `createSettingsValidator` підтримують імпорт та відновлення налаштувань. Актуальну сигнатуру кожної функції дивіться в [індексі API](../../reference/api-index.mdx).

## Серверний рендеринг і тести {#server-rendering-and-tests}

На сервері створюйте окремі сховища для кожного запиту; інакше змінне сховище на рівні модуля може передавати стан одного користувача між різними запитами. Браузерне збереження доступне лише після гідратації. Виконуйте рендеринг стабільного початкового стану на обох сторонах, а потім застосовуйте збережені налаштування.

Тестуйте початковий стан, дії, перезавантаження, оновлення версії та недоступність сховища. Використовуйте ізольовані ключі сховища й скидайте стан сховищ між тестами. Ніколи не зберігайте паролі, приватні ключі або авторитетні рішення щодо прав доступу в персистентному UI-сховищі.
