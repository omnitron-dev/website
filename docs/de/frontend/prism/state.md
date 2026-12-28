---
id: "de/frontend/prism/state"
slug: "/de/docs/frontend/prism/state"
title: "State und Persistenz"
description: "Lokale UI-Stores, persistierte Einstellungen, Migrationen und die Abgrenzung zum Server-State."
locale: "de"
canonicalId: "frontend/prism/state"
canonicalSha256: "abd74771073f6eff"
---

# State und Persistenz {#state-and-persistence}

Importieren Sie Store-Factories aus `@omnitron-dev/prism/state`. Sie kapseln Zustand mit Immer-Updates, optionaler Persistenz und DevTools-Integration. Nutzen Sie diese Stores für den lokalen Zustand der Benutzeroberfläche. Halten Sie Ergebnisse von Remote-Abfragen im [Query-Cache von Netron](../netron/caching.md), der deren Aktualisierungs- und Invalidierungsregeln verwaltet.

## Einen Store auswählen {#choose-a-store}

| Factory | Verwendungszweck | Persistenz |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Panels, Auswahl und flüchtige Steuerelemente | Deaktiviert |
| `createPrismStore(initializer, options)` | Ein Store mit explizit gewählter Middleware | Opt-in über `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Einstellungen, die ein Neuladen überdauern | Aktiviert; stellt die `persist`-API bereit |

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

Lesen Sie in einer Komponente jeweils den kleinstmöglichen Ausschnitt:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

Verwenden Sie außerhalb von React die Methoden `getState()` und `subscribe()` des zurückgegebenen Stores. Rufen Sie die Unsubscribe-Funktion auf, wenn der Consumer verworfen wird. Umschließen Sie einen beliebigen Store mit `createSelectors(store)`, um automatisch typisierte `.use.<field>()`-Selektor-Hooks zu generieren. `createPrismStore` stellt Persistenzschlüsseln automatisch das Präfix `prism-${name}` voran; nutzen Sie `PersistedStore.initializeDefaults(defaults)` und `getDefaultSettings()`, um Standardeinstellungen beim Start zu initialisieren.

## Integrierte Stores {#built-in-stores}

| Hook | Zuständigkeit |
| --- | --- |
| `useSettingsStore` | Theme-Einstellungen, Darstellungsdichte, Navigation und Anwendungseinstellungen |
| `useThemeStore` | Der eigenständige Theme-Store; erstellen Sie keine zweite Source of Truth für einen `PrismProvider`-Baum |
| `useUIStore` | Gemeinsam genutzter Zustand der Benutzeroberfläche |
| `useAuthStore` | Lokaler Darstellungszustand der Authentifizierung |

Jeder exportiert zudem einen Alias ohne Hook: `settingsStore`, `themeStore`, `uiStore` und `authStore`. Folgen Sie bei einer Anwendung mit Provider dem [Theme-Leitfaden](./theme.md) und aktualisieren Sie `useSettingsStore`. Der Authentifizierungszustand in einem Browser-Store erzwingt keinen Serverzugriff; verwenden Sie für RPC-Sitzungen den [Netron Auth-Provider](../netron/auth.md).

## Einstellungen gezielt persistieren {#persist-preferences-deliberately}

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

Die persistierte Factory fängt Fehler durch nicht verfügbaren Speicher ab. Ihre Standardmigration behält Felder bei, deren Namen und Grundstrukturen weiterhin den aktuellen Standardwerten entsprechen. Ein geändertes Domänenmodell erfordert eine explizite Migration: Übereinstimmende primitive Typen begründen noch keine semantische Kompatibilität.

Die `persist`-Oberfläche umfasst `hasHydrated`, `rehydrate`, `clearStorage`, `onHydrate`, `onFinishHydration`, `getOptions` und `setOptions`. Prüfen Sie die Hydration, bevor Sie eine von Einstellungen abhängige Ansicht rendern, und entfernen Sie die Hydration-Listener beim Unmount.

Für strukturierte Migrationen exportiert derselbe Subpath `runMigrations`, `createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`, `createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration` und `createTransformMigration`. `validateMigrations` und `getMigrationInfo` helfen bei der Überprüfung einer Migrationskette. `exportSettings`, `importSettings`, `checkSettingsVersion`, `clearSettings` und `createSettingsValidator` unterstützen den Import und die Wiederherstellung von Einstellungen. Konsultieren Sie den [API-Index](../../reference/api-index.mdx) für die jeweils aktuelle Signatur.

## Server-Rendering und Tests {#server-rendering-and-tests}

Erstellen Sie auf dem Server anfragespezifische Stores; ein veränderlicher Store auf Modulebene könnte sonst Benutzerzustände zwischen Anfragen teilen. Browser-Persistenz steht erst nach der Hydration zur Verfügung. Rendern Sie auf beiden Seiten einen stabilen Anfangszustand und wenden Sie anschließend die persistierten Einstellungen an.

Testen Sie den Anfangszustand, Aktionen, das Neuladen, ein Versions-Upgrade sowie nicht verfügbaren Speicher. Verwenden Sie isolierte Speicherschlüssel und setzen Sie Stores zwischen den Tests zurück. Speichern Sie niemals Passwörter, private Schlüssel oder maßgebliche Berechtigungsentscheidungen in einem persistierten UI-Store.
