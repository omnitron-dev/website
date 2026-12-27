---
id: "pl/frontend/prism/state"
slug: "/pl/docs/frontend/prism/state"
title: "Stan i trwałość"
description: "Lokalne store'y UI, utrwalane preferencje, migracje oraz granica ze stanem serwera."
locale: "pl"
canonicalId: "frontend/prism/state"
canonicalSha256: "98573e8437ba6b5e"
---

# Stan i trwałość {#state-and-persistence}

Importuj fabryki store'ów z `@omnitron-dev/prism/state`. Opakowują one Zustand
w aktualizacje Immer, opcjonalne utrwalanie oraz integrację z DevTools. Stosuj
te store'y do lokalnego stanu interfejsu. Wyniki zapytań zdalnych przechowuj w
[pamięci podręcznej zapytań Netron](../netron/caching.md), która zarządza ich regułami
odświeżania i unieważniania.

## Wybór store'a {#choose-a-store}

| Fabryka | Zastosowanie | Utrwalanie |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Panele, zaznaczenia i tymczasowe kontrolki | Wyłączone |
| `createPrismStore(initializer, options)` | Store z jawnie wybranym middleware | Włączane przez `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Preferencje zachowywane po przeładowaniu | Włączone; udostępnia API `persist` |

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

Odczytuj w komponencie najmniejszy możliwy wycinek stanu:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

Poza komponentami Reacta odwołuj się do `getState()` oraz `subscribe()` zwracanego
store'a. Po zakończeniu pracy odbiorcy wywołaj funkcję anulującą subskrypcję.

## Wbudowane store'y {#built-in-stores}

| Hook | Odpowiedzialność |
| --- | --- |
| `useSettingsStore` | Preferencje motywu, zagęszczenie interfejsu, nawigacja i ustawienia aplikacji |
| `useThemeStore` | Samodzielny store motywu; nie twórz drugiego źródła prawdy dla drzewa `PrismProvider` |
| `useUIStore` | Współdzielony stan interfejsu |
| `useAuthStore` | Lokalny stan prezentacji uwierzytelniania |

Każdy z nich eksportuje również alias niebędący hookiem: `settingsStore`, `themeStore`,
`uiStore` oraz `authStore`. W przypadku aplikacji opartej na providerze postępuj zgodnie z
[przewodnikiem po motywach](./theme.md) i aktualizuj `useSettingsStore`.
Stan uwierzytelniania w przeglądarkowym store nie wymusza dostępu po stronie serwera;
do sesji RPC użyj [dostawcy uwierzytelniania Netron](../netron/auth.md).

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

Fabryka store'u utrwalanego przechwytuje błędy niedostępności pamięci. Jej domyślna
migracja zachowuje pola, których nazwy i podstawowe kształty nadal pasują do
bieżących wartości domyślnych. Zmieniony model domenowy wymaga jawnej migracji:
zgodność typów prostych nie oznacza kompatybilności semantycznej.

Interfejs `persist` obejmuje `hasHydrated`, `rehydrate`, `clearStorage`,
`onHydrate`, `onFinishHydration`, `getOptions` i `setOptions`. Sprawdź
hydratację przed wyrenderowaniem ekranu zależnego od preferencji; przy odmontowaniu
usuń nasłuchiwanie zdarzeń hydratacji.

Do ustrukturyzowanych migracji ta sama podścieżka eksportuje `runMigrations`,
`createVersionedStorage`, `createVersionedPersistOptions`,
`createMigration`, `createRenameMigration`, `createAddFieldMigration`,
`createRemoveFieldMigration` oraz `createTransformMigration`.
`validateMigrations` i `getMigrationInfo` pomagają w inspekcji łańcucha migracji.
`exportSettings`, `importSettings`, `checkSettingsVersion`,
`clearSettings` oraz `createSettingsValidator` wspierają importowanie i
odzyskiwanie preferencji. Sprawdź [indeks API](../../reference/api-index.mdx),
aby poznać aktualną sygnaturę każdej funkcji.

## Renderowanie na serwerze i testy {#server-rendering-and-tests}

Na serwerze twórz store'y powiązane z pojedynczym żądaniem; w przeciwnym razie
modyfikowalny store na poziomie modułu może współdzielić stan użytkowników między żądaniami.
Utrwalanie w przeglądarce jest dostępne dopiero po hydratacji. Renderuj stabilny stan
początkowy po obu stronach, a następnie zastosuj utrwalone preferencje.

Testuj stan początkowy, akcje, przeładowanie, podniesienie wersji oraz niedostępność
pamięci. Używaj izolowanych kluczy i resetuj store'y między testami.
Nigdy nie umieszczaj haseł, kluczy prywatnych ani autorytatywnych decyzji o uprawnieniach
w utrwalanym store UI.
