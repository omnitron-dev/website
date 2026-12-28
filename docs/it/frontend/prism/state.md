---
id: "it/frontend/prism/state"
slug: "/it/docs/frontend/prism/state"
title: "Stato e persistenza"
description: "Store UI locali, preferenze persistenti, migrazioni e confine con lo stato del server."
locale: "it"
canonicalId: "frontend/prism/state"
canonicalSha256: "abd74771073f6eff"
---

# Stato e persistenza {#state-and-persistence}

Importa le factory degli store da `@omnitron-dev/prism/state`. Incapsulano Zustand
con aggiornamenti Immer, persistenza opzionale e integrazione con DevTools. Usa
questi store per lo stato locale dell'interfaccia. Mantieni i risultati delle query remote nella
[cache delle query di Netron](../netron/caching.md), che ne gestisce le regole di
aggiornamento e invalidazione.

## Scegliere uno store {#choose-a-store}

| Factory | Usalo per | Persistenza |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Pannelli, selezione e controlli transitori | Disabilitata |
| `createPrismStore(initializer, options)` | Uno store con scelte esplicite di middleware | Opzionale tramite `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Preferenze che sopravvivono ai ricaricamenti | Abilitata; espone l'API `persist` |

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

Leggi la porzione più piccola in un componente:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

Al di fuori di React, usa `getState()` e `subscribe()` dello store restituito.
Chiama la funzione di annullamento della sottoscrizione quando il consumer viene eliminato. Avvolgi qualsiasi store
con `createSelectors(store)` per generare automaticamente hook selettori tipizzati `.use.<field>()`.
`createPrismStore` aggiunge automaticamente il prefisso `prism-${name}` alle chiavi di persistenza;
usa `PersistedStore.initializeDefaults(defaults)` e
`getDefaultSettings()` durante il bootstrap dei valori predefiniti delle impostazioni.

## Store integrati {#built-in-stores}

| Hook | Responsabilità |
| --- | --- |
| `useSettingsStore` | Preferenze del tema, densità, navigazione e impostazioni dell'applicazione |
| `useThemeStore` | Lo store autonomo del tema; non creare una seconda fonte di verità per un albero `PrismProvider` |
| `useUIStore` | Stato condiviso dell'interfaccia |
| `useAuthStore` | Stato locale di presentazione dell'autenticazione |

Ciascuno esporta anche un alias non-hook: `settingsStore`, `themeStore`,
`uiStore` e `authStore`. Per un'applicazione basata su provider, segui la
[guida ai temi](./theme.md) e aggiorna `useSettingsStore`.
Lo stato di autenticazione in uno store del browser non impone il controllo degli accessi sul server;
usa il [provider di autenticazione Netron](../netron/auth.md) per le sessioni RPC.

## Rendere persistenti le preferenze in modo intenzionale {#persist-preferences-deliberately}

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

La factory persistente intercetta gli errori di storage non disponibile. La sua
migrazione predefinita mantiene i campi i cui nomi e la cui struttura di base corrispondono ancora ai
valori predefiniti attuali. Un modello di dominio modificato richiede una migrazione esplicita:
la corrispondenza dei tipi primitivi non garantisce la compatibilità semantica.

La superficie `persist` include `hasHydrated`, `rehydrate`, `clearStorage`,
`onHydrate`, `onFinishHydration`, `getOptions` e `setOptions`. Verifica
l'idratazione prima di eseguire il rendering di una schermata dipendente dalle preferenze; rimuovi i
listener di idratazione allo smontaggio.

Per le migrazioni strutturate, lo stesso subpath esporta `runMigrations`,
`createVersionedStorage`, `createVersionedPersistOptions`,
`createMigration`, `createRenameMigration`, `createAddFieldMigration`,
`createRemoveFieldMigration` e `createTransformMigration`.
`validateMigrations` e `getMigrationInfo` aiutano a ispezionare una catena di migrazioni.
`exportSettings`, `importSettings`, `checkSettingsVersion`,
`clearSettings` e `createSettingsValidator` supportano l'importazione e il ripristino
delle preferenze. Consulta l'[indice delle API](../../reference/api-index.mdx)
per ciascuna firma corrente.

## Rendering lato server e test {#server-rendering-and-tests}

Crea store specifici per richiesta sul server; in caso contrario, uno store mutabile a livello di modulo
può condividere lo stato utente tra le richieste. La persistenza nel browser è
disponibile solo dopo l'idratazione. Esegui il rendering di uno stato iniziale stabile su entrambi
i lati, quindi applica le preferenze persistenti.

Testa lo stato iniziale, le azioni, il ricaricamento, un aggiornamento di versione e lo storage
non disponibile. Usa chiavi di storage isolate e reimposta gli store tra un test e l'altro.
Non inserire mai password, chiavi private o una decisione autoritativa sui permessi
in uno store UI persistente.
