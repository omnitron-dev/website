---
id: "pl/frontend/prism/state"
slug: "/pl/docs/frontend/prism/state"
title: "Stan i persystencja"
description: "Lokalne magazyny UI, utrwalane preferencje, migracje oraz granica ze stanem serwera."
locale: "pl"
canonicalId: "frontend/prism/state"
canonicalSha256: "abd74771073f6eff"
---

# Stan i persystencja {#state-and-persistence}

Importuj fabryki magazynów z `@omnitron-dev/prism/state`. Opakowują one
bibliotekę Zustand w aktualizacje oparte na Immer, opcjonalną persystencję
oraz integrację z DevTools. Używaj tych magazynów do przechowywania
lokalnego stanu interfejsu. Wyniki zapytań zdalnych utrzymuj w
[pamięci podręcznej zapytań Netron](../netron/caching.md), która zarządza
ich regułami odświeżania i unieważniania.

## Wybór magazynu {#choose-a-store}

| Fabryka | Zastosowanie | Persystencja |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Panele, zaznaczenia i ulotne elementy sterujące | Wyłączona |
| `createPrismStore(initializer, options)` | Magazyn z jawnym wyborem middleware | Włączana opcjonalnie przez `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Preferencje zachowywane po przeładowaniu strony | Włączona; udostępnia API `persist` |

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

Odczytuj w komponencie najmniejszy potrzebny wycinek stanu:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

Poza środowiskiem React korzystaj z metod `getState()` oraz `subscribe()`
zwracanego magazynu. Pamiętaj o wywołaniu funkcji anulującej subskrypcję po
usunięciu konsumenta. Opakuj dowolny magazyn funkcją `createSelectors(store)`,
aby automatycznie wygenerować typowane hooki selektorów `.use.<field>()`.
`createPrismStore` automatycznie dodaje prefiks `prism-${name}` do kluczy
persystencji; podczas inicjalizacji domyślnych ustawień używaj
`PersistedStore.initializeDefaults(defaults)` oraz `getDefaultSettings()`.

## Wbudowane magazyny {#built-in-stores}

| Hook | Odpowiedzialność |
| --- | --- |
| `useSettingsStore` | Preferencje motywu, gęstość interfejsu, nawigacja i ustawienia aplikacji |
| `useThemeStore` | Samodzielny magazyn motywu; nie twórz drugiego źródła prawdy dla drzewa `PrismProvider` |
| `useUIStore` | Współdzielony stan interfejsu |
| `useAuthStore` | Lokalny stan prezentacji uwierzytelniania |

Każdy z nich eksportuje także alias niebędący hookiem: `settingsStore`,
`themeStore`, `uiStore` oraz `authStore`. W przypadku aplikacji opartej na
providerze postępuj zgodnie z [przewodnikiem po motywach](./theme.md) i
aktualizuj `useSettingsStore`. Stan uwierzytelniania w magazynie
przeglądarki nie egzekwuje dostępu po stronie serwera; do sesji RPC używaj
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

Fabryka z persystencją przechwytuje błędy niedostępności pamięci masowej.
Jej domyślna migracja zachowuje pola, których nazwy i podstawowe kształty
nadal odpowiadają bieżącym wartościom domyślnym. Zmiana modelu domenowego
wymaga jawnej migracji: zgodność typów prostych nie gwarantuje zgodności
semantycznej.

Interfejs `persist` obejmuje `hasHydrated`, `rehydrate`, `clearStorage`,
`onHydrate`, `onFinishHydration`, `getOptions` oraz `setOptions`. Przed
wyrenderowaniem widoku zależnego od preferencji sprawdź stan hydracji;
przy odmontowaniu komponentu wyrejestruj nasłuchiwacze hydracji.

Na potrzeby ustrukturyzowanych migracji ta sama podścieżka eksportuje
`runMigrations`, `createVersionedStorage`, `createVersionedPersistOptions`,
`createMigration`, `createRenameMigration`, `createAddFieldMigration`,
`createRemoveFieldMigration` oraz `createTransformMigration`.
Funkcje `validateMigrations` i `getMigrationInfo` ułatwiają inspekcję
łańcucha migracji. Funkcje `exportSettings`, `importSettings`,
`checkSettingsVersion`, `clearSettings` oraz `createSettingsValidator`
wspierają import i odzyskiwanie preferencji. Aktualne sygnatury
poszczególnych funkcji znajdziesz w [indeksie API](../../reference/api-index.mdx).

## Renderowanie po stronie serwera i testy {#server-rendering-and-tests}

Po stronie serwera twórz magazyny powiązane z konkretnym żądaniem; w
przeciwnym razie mutowalny magazyn na poziomie modułu może współdzielić stan
użytkownika między żądaniami. Persystencja w przeglądarce jest dostępna
dopiero po hydracji. Wyrenderuj stabilny stan początkowy po obu stronach,
a następnie zastosuj utrwalone preferencje.

Testuj stan początkowy, akcje, przeładowanie strony, aktualizację wersji
oraz brak dostępu do pamięci masowej. Używaj izolowanych kluczy pamięci
i resetuj magazyny między testami. Nigdy nie umieszczaj haseł, kluczy
prywatnych ani autorytatywnych decyzji o uprawnieniach w utrwalanym
magazynie UI.
