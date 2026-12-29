---
id: "uk/frontend/prism/state"
slug: "/uk/docs/frontend/prism/state"
title: "Стан і збереження"
description: "Локальні сховища інтерфейсу, збережені налаштування, міграції та межа із серверним станом."
locale: "uk"
canonicalId: "frontend/prism/state"
canonicalSha256: "e8c907bb68139eba"
---

# Стан і збереження {#state-and-persistence}

Імпортуйте фабрики сховищ із `@omnitron-dev/prism/state`. Вони обгортають Zustand із оновленнями через Immer, опціональним збереженням та інтеграцією з DevTools. Використовуйте ці сховища для локального стану інтерфейсу. Результати віддалених запитів тримайте в [кеші запитів Netron](../netron/caching.md), який керує правилами їхнього оновлення та інвалідації.

## Вибір сховища {#choose-a-store}

| Фабрика | Призначення | Збереження |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Панелі, вибір елементів і тимчасові елементи керування | Вимкнено |
| `createPrismStore(initializer, options)` | Сховище з явним вибором проміжного ПЗ | Вмикається через `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Налаштування, що зберігаються після перезавантаження | Увімкнено; надає API `persist` |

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

Зчитуйте найменший потрібний фрагмент стану в компоненті:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

Поза межами React використовуйте методи `getState()` і `subscribe()` повернутого сховища. Викликайте функцію відписки, коли споживач видаляється. Обгорніть будь-яке сховище функцією `createSelectors(store)`, щоб автоматично згенерувати типізовані хуки-селектори `.use.<field>()`. За замовчуванням `createPrismStore` додає до ключів збереження префікс `prism-${name}`, якщо ви не перевизначили ключ через `persist.name`; також зауважте, що `options.devtools` за замовчуванням має значення `true`, коли `typeof window !== 'undefined'` (зокрема у продакшн-збірках, якщо ви явно не задали `devtools: false`). Для сховищ зі збереженням, повернутих функцією `createPersistedStore`, під час початкового ініціювання значень за замовчуванням викликайте `store.initializeDefaults(defaults)` (наприклад, `useSettingsStore.initializeDefaults(defaults)`) разом із `getDefaultSettings()`.

## Вбудовані сховища {#built-in-stores}

| Хук | Відповідальність |
| --- | --- |
| `useSettingsStore` | Налаштування теми, щільність, `fontSize` (обмежений діапазоном `12`–`20`), `sidebarCollapsed` (`setSidebarCollapsed` / `getSidebarCollapsed`), `tableRowsPerPage` (`setTableRowsPerPage` / `getTableRowsPerPage`), `updateSettings`, `reset` і `canReset` |
| `useThemeStore` | Окреме сховище теми (`@deprecated`); не створюйте друге джерело істини для дерева `PrismProvider` |
| `useUIStore` | Спільний стан інтерфейсу |
| `useAuthStore` | Локальний стан відображення автентифікації (починається зі `status: 'loading'` і зберігає лише `{ status, sessionId }` через `partialize`) |

Кожне вбудоване сховище також експортує сховище хуків, обгорнуте через `createSelectors(...)` — `settingsStore`, `themeStore`, `uiStore` і `authStore`, — яке надає згенеровані React-хуки-селектори `.use.<field>()` разом із `.getState()` та `.subscribe()` поза React. Для застосунку з провайдером дотримуйтеся [посібника з теми](./theme.md) і оновлюйте `useSettingsStore`. Стан автентифікації у браузерному сховищі не забезпечує серверний контроль доступу; для RPC-сесій використовуйте [провайдер автентифікації Netron](../netron/auth.md).

## Свідоме збереження налаштувань {#persist-preferences-deliberately}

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

Фабрика зі збереженням перехоплює помилки недоступного сховища. Її міграція за замовчуванням зберігає поля, імена та базова структура яких усе ще відповідають поточним значенням за замовчуванням. Зміна доменної моделі потребує явної міграції: збіг примітивних типів не гарантує семантичної сумісності.

Інтерфейс `persist` містить `hasHydrated`, `rehydrate`, `clearStorage`, `onHydrate`, `onFinishHydration`, `getOptions` і `setOptions`. Перевіряйте завершення гідратації перед рендерингом екрана, що залежить від налаштувань; відписуйте слухачів гідратації під час розмонтування.

Для структурованих міграцій той самий підшлях експортує `runMigrations`, `createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`, `createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration` і `createTransformMigration`. `validateMigrations` і `getMigrationInfo` допомагають перевірити ланцюжок міграцій. `exportSettings`, `importSettings`, `checkSettingsVersion`, `clearSettings` і `createSettingsValidator` підтримують імпорт і відновлення налаштувань. Перегляньте [індекс API](../../reference/api-index.mdx), щоб дізнатися актуальну сигнатуру кожної функції.

## Серверний рендеринг і тестування {#server-rendering-and-tests}

На сервері створюйте окремі сховища для кожного запиту; інакше змінне сховище на рівні модуля може поширювати стан користувача між запитами. Браузерне збереження доступне лише після гідратації. Виконуйте рендеринг стабільного початкового стану з обох боків, а потім застосовуйте збережені налаштування.

Тестуйте початковий стан, дії, перезавантаження, оновлення версії та недоступне сховище. Використовуйте ізольовані ключі сховища й скидайте сховища між тестами. Ніколи не розміщуйте паролі, приватні ключі або остаточні рішення щодо прав доступу в збереженому UI-сховищі.
