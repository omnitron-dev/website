---
id: "uk/frontend/prism/state"
slug: "/uk/docs/frontend/prism/state"
title: "Стан і збереження"
description: "Локальні UI-сховища, збережені налаштування, міграції та межа із серверним станом."
locale: "uk"
canonicalId: "frontend/prism/state"
canonicalSha256: "98573e8437ba6b5e"
---

# Стан і збереження {#state-and-persistence}

Імпортуйте фабрики сховищ із `@omnitron-dev/prism/state`. Вони обгортають Zustand із оновленнями через Immer, необов'язковим збереженням та інтеграцією з DevTools. Використовуйте ці сховища для локального стану інтерфейсу. Результати віддалених запитів тримайте в [кеші запитів Netron](../netron/caching.md), який керує правилами їх оновлення та інвалідації.

## Вибір сховища {#choose-a-store}

| Фабрика | Для чого використовувати | Збереження |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Панелі, виділення та тимчасові елементи керування | Вимкнено |
| `createPrismStore(initializer, options)` | Сховище з явним вибором проміжного програмного забезпечення | Вмикається через `options.persist` |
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

Зчитуйте найменший потрібний фрагмент стану в компоненті:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

Поза React використовуйте методи `getState()` та `subscribe()` повернутого сховища. Викликайте функцію відписки, коли споживач вивільняється.

## Вбудовані сховища {#built-in-stores}

| Хук | Відповідальність |
| --- | --- |
| `useSettingsStore` | Налаштування теми, щільність інтерфейсу, навігація та параметри застосунку |
| `useThemeStore` | Окреме сховище теми; не створюйте друге джерело істини для дерева `PrismProvider` |
| `useUIStore` | Спільний стан інтерфейсу |
| `useAuthStore` | Локальний стан відображення автентифікації |

Для кожного з них також експортується псевдонім без хука: `settingsStore`, `themeStore`, `uiStore` та `authStore`. У застосунку на основі провайдера дотримуйтеся [посібника з тем](./theme.md) та оновлюйте `useSettingsStore`. Стан автентифікації у браузерному сховищі не забезпечує контроль доступу на сервері; використовуйте [провайдер автентифікації Netron](../netron/auth.md) для RPC-сесій.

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

Фабрика зі збереженням перехоплює помилки недоступності сховища. Її типова міграція зберігає поля, імена та базові структури яких усе ще відповідають поточним значенням за замовчуванням. Змінена доменна модель потребує явної міграції: збіг примітивних типів не гарантує семантичної сумісності.

Інтерфейс `persist` містить `hasHydrated`, `rehydrate`, `clearStorage`, `onHydrate`, `onFinishHydration`, `getOptions` та `setOptions`. Перевіряйте завершення гідратації перед рендерингом екрана, що залежить від налаштувань; видаляйте слухачів гідратації під час розмонтування.

Для структурованих міграцій той самий підшлях експортує `runMigrations`, `createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`, `createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration` та `createTransformMigration`. `validateMigrations` і `getMigrationInfo` допомагають перевіряти ланцюжок міграцій. `exportSettings`, `importSettings`, `checkSettingsVersion`, `clearSettings` та `createSettingsValidator` підтримують імпорт і відновлення налаштувань. Перегляньте [індекс API](../../reference/api-index.mdx), щоб дізнатися актуальні сигнатури кожного методу.

## Серверний рендеринг і тестування {#server-rendering-and-tests}

На сервері створюйте окремі сховища для кожного запиту; інакше змінне сховище на рівні модуля може поширювати стан користувача між запитами. Браузерне збереження доступне лише після гідратації. Рендеріть стабільний початковий стан з обох боків, а потім застосовуйте збережені налаштування.

Тестуйте початковий стан, дії, перезавантаження, оновлення версії та недоступність сховища. Використовуйте ізольовані ключі сховища та скидайте стан сховищ між тестами. Ніколи не зберігайте паролі, приватні ключі чи остаточні рішення щодо прав доступу в постійному UI-сховищі.
