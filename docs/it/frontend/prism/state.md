---
id: "it/frontend/prism/state"
slug: "/it/docs/frontend/prism/state"
title: "Stato e persistenza"
description: "Store locali dell'interfaccia utente, preferenze persistenti, migrazioni e confine con lo stato del server."
locale: "it"
canonicalId: "frontend/prism/state"
canonicalSha256: "98573e8437ba6b5e"
---

# Stato e persistenza {#state-and-persistence}

Importa le factory degli store da `@omnitron-dev/prism/state`. Incapsulano
Zustand con aggiornamenti Immer, persistenza opzionale e integrazione DevTools.
Usa questi store per lo stato locale dell'interfaccia. Mantieni i risultati
delle query remote nella [cache delle query di Netron](../netron/caching.md),
che ne gestisce le regole di aggiornamento e invalidazione.

## Scegliere uno store {#choose-a-store}

| Factory | Quando usarla | Persistenza |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Pannelli, selezioni e controlli transitori | Disabilitata |
| `createPrismStore(initializer, options)` | Uno store con scelte esplicite di middleware | Opt-in tramite `options.persist` |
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

Leggi la porzione minima all'interno di un componente:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

Al di fuori di React, usa `getState()` e `subscribe()` dello store restituito.
Chiama la funzione di disiscrizione quando il consumatore viene dismesso.

## Store integrati {#built-in-stores}

| Hook | Responsabilità |
| --- | --- |
| `useSettingsStore` | Preferenze del tema, densità, navigazione e impostazioni dell'applicazione |
| `useThemeStore` | Lo store autonomo del tema; non creare una seconda fonte di verità per un albero `PrismProvider` |
| `useUIStore` | Stato condiviso dell'interfaccia |
| `useAuthStore` | Stato locale di presentazione dell'autenticazione |

Ciascuno esporta anche un alias non-hook: `settingsStore`, `themeStore`,
`uiStore` e `authStore`. Per un'applicazione basata su provider, segui la
[guida ai temi](./theme.md) e aggiorna `useSettingsStore`. Lo stato di
autenticazione in uno store del browser non applica il controllo degli accessi
sul server; usa il [provider di autenticazione Netron](../netron/auth.md) per le
sessioni RPC.

## Persistere le preferenze in modo deliberato {#persist-preferences-deliberately}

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

La factory persistente intercetta gli errori dovuti a storage non disponibile.
La sua migrazione predefinita conserva i campi i cui nomi e la cui forma di base
corrispondono ancora ai valori predefiniti correnti. Un modello di dominio
modificato richiede una migrazione esplicita: la corrispondenza dei tipi
primitivi non garantisce la compatibilità semantica.

La superficie `persist` include `hasHydrated`, `rehydrate`, `clearStorage`,
`onHydrate`, `onFinishHydration`, `getOptions` e `setOptions`. Verifica
l'avvenuta idratazione prima di renderizzare una schermata dipendente dalle
preferenze; rimuovi i listener di idratazione allo smontaggio.

Per le migrazioni strutturate, lo stesso subpath esporta `runMigrations`,
`createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`,
`createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration`
e `createTransformMigration`. `validateMigrations` e `getMigrationInfo` aiutano
a ispezionare una catena di migrazioni. `exportSettings`, `importSettings`,
`checkSettingsVersion`, `clearSettings` e `createSettingsValidator` supportano
l'importazione e il ripristino delle preferenze. Consulta l'[indice delle API](../../reference/api-index.mdx)
per ciascuna firma corrente.

## Rendering lato server e test {#server-rendering-and-tests}

Crea store specifici per richiesta sul server; altrimenti uno store mutabile a
livello di modulo può condividere lo stato utente tra richieste diverse. La
persistenza nel browser è disponibile solo dopo l'idratazione. Renderizza uno
stato iniziale stabile su entrambi i lati, quindi applica le preferenze
persistenti.

Verifica tramite test lo stato iniziale, le azioni, il ricaricamento,
l'aggiornamento di versione e lo storage non disponibile. Usa chiavi di storage
isolate e reimposta gli store tra un test e l'altro. Non memorizzare mai
password, chiavi private o decisioni autorizzative autorevoli in uno store UI
persistente.
