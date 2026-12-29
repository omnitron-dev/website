---
id: "pl/frontend/prism/state"
slug: "/pl/docs/frontend/prism/state"
title: "Stan i trwałość"
description: "Lokalne magazyny interfejsu użytkownika, utrwalane preferencje, migracje oraz granica ze stanem serwera."
locale: "pl"
canonicalId: "frontend/prism/state"
canonicalSha256: "e8c907bb68139eba"
---

# Stan i trwałość {#state-and-persistence}

Fabryki magazynów importuj z `@omnitron-dev/prism/state`. Opakowują one
bibliotekę Zustand w aktualizacje Immer, opcjonalne utrwalanie stanu oraz
integrację z DevTools. Magazyny te służą do obsługi lokalnego stanu interfejsu.
Wyniki zapytań zdalnych przechowuj w [pamięci podręcznej zapytań Netron](../netron/caching.md),
która odpowiada za reguły ich odświeżania i unieważniania.

## Wybór magazynu {#choose-a-store}

| Fabryka | Zastosowanie | Utrwalanie |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Panele, zaznaczenia i tymczasowe elementy sterujące | Wyłączone |
| `createPrismStore(initializer, options)` | Magazyn z jawnym wyborem warstw pośrednich (middleware) | Opcjonalne przez `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Preferencje zachowywane po przeładowaniu strony | Włączone; udostępnia API `persist` |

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

W komponencie odczytuj najmniejszy potrzebny wycinek stanu:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

W kodzie niezależnym od biblioteki React używaj metod `getState()` i `subscribe()`
zwracanego magazynu. Wywołuj funkcję anulującą subskrypcję podczas zwalniania
odbiorcy. Opakuj dowolny magazyn wywołaniem `createSelectors(store)`, aby
automatycznie wygenerować typowane hooki selektorów `.use.<field>()`.
Funkcja `createPrismStore` domyślnie poprzedza klucze utrwalania prefiksem
`prism-${name}`, chyba że nadpiszesz klucz za pomocą `persist.name`; zwróć też
uwagę, że `options.devtools` ma domyślnie wartość `true` zawsze, gdy
`typeof window !== 'undefined'` (dotyczy to również kompilacji produkcyjnych,
o ile jawnie nie ustawisz `devtools: false`). Na utrwalanych magazynach
zwróconych przez `createPersistedStore` wywołaj
`store.initializeDefaults(defaults)` (na przykład
`useSettingsStore.initializeDefaults(defaults)`) razem z `getDefaultSettings()`
podczas inicjalizacji domyślnych ustawień.

## Wbudowane magazyny {#built-in-stores}

| Hook | Odpowiedzialność |
| --- | --- |
| `useSettingsStore` | Preferencje motywu, gęstość interfejsu, `fontSize` (ograniczone do `12`–`20`), `sidebarCollapsed` (`setSidebarCollapsed` / `getSidebarCollapsed`), `tableRowsPerPage` (`setTableRowsPerPage` / `getTableRowsPerPage`), `updateSettings`, `reset` oraz `canReset` |
| `useThemeStore` | Samodzielny magazyn motywu (`@deprecated`); nie twórz drugiego źródła prawdy dla drzewa `PrismProvider` |
| `useUIStore` | Współdzielony stan interfejsu |
| `useAuthStore` | Lokalny stan prezentacji uwierzytelniania (rozpoczyna ze stanem `status: 'loading'` i utrwala wyłącznie `{ status, sessionId }` przez `partialize`) |

Każdy wbudowany magazyn eksportuje również magazyn hooków opakowany przez
`createSelectors(...)` — `settingsStore`, `themeStore`, `uiStore` oraz
`authStore` — udostępniający wygenerowane hooki selektorów React `.use.<field>()`
obok metod `.getState()` i `.subscribe()` do użycia w kodzie niezależnym od
biblioteki React. W przypadku aplikacji opartej na dostawcy (provider)
postępuj zgodnie z [przewodnikiem po motywach](./theme.md) i aktualizuj
`useSettingsStore`. Stan uwierzytelniania w magazynie przeglądarki nie
egzekwuje dostępu po stronie serwera; do obsługi sesji RPC używaj
[dostawcy uwierzytelniania Netron](../netron/auth.md).

## Świadome utrwalanie preferencji {#persist-preferences-deliberately}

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

Fabryka magazynów utrwalanych przechwytuje błędy niedostępności pamięci
masowej. Jej domyślna migracja zachowuje pola, których nazwy i podstawowe
kształty nadal odpowiadają bieżącym wartościom domyślnym. Zmiana modelu
domenowego wymaga jawnej migracji: zgodność typów prymitywnych nie gwarantuje
zgodności semantycznej.

Interfejs `persist` obejmuje metody `hasHydrated`, `rehydrate`,
`clearStorage`, `onHydrate`, `onFinishHydration`, `getOptions` oraz
`setOptions`. Przed wyrenderowaniem ekranu zależnego od preferencji sprawdź
stan hydracji; przy odmontowaniu komponentu usuń nasłuchiwanie zdarzeń hydracji.

Do ustrukturyzowanych migracji ta sama podścieżka eksportuje `runMigrations`,
`createVersionedStorage`, `createVersionedPersistOptions`,
`createMigration`, `createRenameMigration`, `createAddFieldMigration`,
`createRemoveFieldMigration` oraz `createTransformMigration`.
Funkcje `validateMigrations` i `getMigrationInfo` pomagają w inspekcji
łańcucha migracji. Funkcje `exportSettings`, `importSettings`,
`checkSettingsVersion`, `clearSettings` i `createSettingsValidator` wspierają
importowanie oraz odzyskiwanie preferencji. Aktualne sygnatury każdej z nich
znajdziesz w [indeksie API](../../reference/api-index.mdx).

## Renderowanie na serwerze i testy {#server-rendering-and-tests}

Na serwerze twórz magazyny powiązane z konkretnym żądaniem; w przeciwnym
razie mutowalny magazyn na poziomie modułu może współdzielić stan użytkownika
między żądaniami. Trwałość w przeglądarce jest dostępna dopiero po hydracji.
Wyrenderuj stabilny stan początkowy po obu stronach, a następnie zastosuj
utrwalone preferencje.

Testuj stan początkowy, akcje, przeładowanie strony, aktualizację wersji oraz
niedostępność pamięci masowej. Stosuj izolowane klucze pamięci i resetuj
magazyny między testami. Nigdy nie przechowuj haseł, kluczy prywatnych ani
autorytatywnych decyzji dotyczących uprawnień w utrwalanym magazynie
interfejsu użytkownika.
