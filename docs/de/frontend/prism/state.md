---
id: "de/frontend/prism/state"
slug: "/de/docs/frontend/prism/state"
title: "Zustand und Persistenz"
description: "Lokale UI-Stores, persistierte Einstellungen, Migrationen und die Abgrenzung zum Serverzustand."
locale: "de"
canonicalId: "frontend/prism/state"
canonicalSha256: "98573e8437ba6b5e"
---

# Zustand und Persistenz {#state-and-persistence}

Importieren Sie Store-Factories aus `@omnitron-dev/prism/state`. Sie erweitern Zustand um Immer-Updates, optionale Persistenz und DevTools-Integration. Verwenden Sie diese Stores für lokalen Oberflächenzustand. Halten Sie Remote-Abfrageergebnisse im [Query-Cache von Netron](../netron/caching.md), der deren Aktualisierungs- und Invalidierungsregeln verwaltet.

## Einen Store auswählen {#choose-a-store}

| Factory | Verwendung | Persistenz |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Panels, Auswahl und flüchtige Steuerelemente | Deaktiviert |
| `createPrismStore(initializer, options)` | Ein Store mit expliziter Middleware-Auswahl | Opt-in über `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Einstellungen, die Neuladevorgänge überdauern | Aktiviert; stellt die `persist`-API bereit |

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

Lesen Sie in einer Komponente das kleinstmögliche Slice:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

Außerhalb von React verwenden Sie `getState()` und `subscribe()` des zurückgegebenen Stores. Rufen Sie die Unsubscribe-Funktion auf, wenn der Consumer verworfen wird.

## Integrierte Stores {#built-in-stores}

| Hook | Zuständigkeit |
| --- | --- |
| `useSettingsStore` | Theme-Einstellungen, Dichte, Navigation und Anwendungseinstellungen |
| `useThemeStore` | Der eigenständige Theme-Store; erstellen Sie keine zweite Source of Truth für einen `PrismProvider`-Baum |
| `useUIStore` | Gemeinsamer Oberflächenzustand |
| `useAuthStore` | Lokaler Darstellungszustand der Authentifizierung |

Jeder Hook exportiert außerdem einen Nicht-Hook-Alias: `settingsStore`, `themeStore`, `uiStore` und `authStore`. Folgen Sie bei einer Provider-gestützten Anwendung dem [Theme-Leitfaden](./theme.md) und aktualisieren Sie `useSettingsStore`. Der Authentifizierungszustand in einem Browser-Store erzwingt keinen Serverzugriff; verwenden Sie den [Netron-Auth-Provider](../netron/auth.md) für RPC-Sitzungen.

## Einstellungen bewusst persistieren {#persist-preferences-deliberately}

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

Die persistierte Factory fängt Fehler bei nicht verfügbarem Speicher ab. Ihre Standardmigration behält Felder bei, deren Namen und grundlegende Strukturen weiterhin den aktuellen Standardwerten entsprechen. Ein geändertes Domänenmodell erfordert eine explizite Migration: Übereinstimmende primitive Typen begründen keine semantische Kompatibilität.

Die `persist`-Schnittstelle umfasst `hasHydrated`, `rehydrate`, `clearStorage`, `onHydrate`, `onFinishHydration`, `getOptions` und `setOptions`. Prüfen Sie die Hydration, bevor Sie einen von Einstellungen abhängigen Bildschirm rendern; entfernen Sie die Hydration-Listener beim Unmount.

Für strukturierte Migrationen exportiert derselbe Subpfad `runMigrations`, `createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`, `createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration` und `createTransformMigration`. `validateMigrations` und `getMigrationInfo` helfen bei der Prüfung einer Migrationskette. `exportSettings`, `importSettings`, `checkSettingsVersion`, `clearSettings` und `createSettingsValidator` unterstützen den Import und die Wiederherstellung von Einstellungen. Konsultieren Sie den [API-Index](../../reference/api-index.mdx) für jede aktuelle Signatur.

## Server-Rendering und Tests {#server-rendering-and-tests}

Erstellen Sie auf dem Server anfragespezifische Stores; ein veränderlicher Store auf Modulebene kann sonst Benutzerzustand zwischen Anfragen teilen. Browser-Persistenz steht erst nach der Hydration zur Verfügung. Rendern Sie auf beiden Seiten einen stabilen Anfangszustand und wenden Sie anschließend persistierte Einstellungen an.

Testen Sie Anfangszustand, Aktionen, Neuladen, ein Versions-Upgrade und nicht verfügbaren Speicher. Verwenden Sie isolierte Storage-Keys und setzen Sie Stores zwischen Tests zurück. Speichern Sie niemals Passwörter, private Schlüssel oder eine maßgebliche Berechtigungsentscheidung in einem persistierten UI-Store.
